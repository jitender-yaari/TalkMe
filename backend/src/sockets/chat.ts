import { Server, Socket } from 'socket.io'
import { nanoid } from 'nanoid'
import { 
  matchmakingQueue, 
  onlineUsers, 
  activeRooms, 
  recentMatches,
  typingState 
} from '../services/redis.js'
import { socketJwtMiddleware, assertNotBanned } from '../middleware/socket-auth.js'
import { sanitizeMessage } from '../utils/sanitize.js'

interface Message {
  id: string
  content: string
  senderId: string
  roomId: string
  timestamp: Date
  status: 'sending' | 'sent' | 'delivered' | 'read'
  type: 'text' | 'system'
}

export function setupChatSocket(io: Server) {
  // Apply JWT middleware — allows unauthenticated (guests), rejects tampered tokens
  io.use(socketJwtMiddleware)

  io.on('connection', async (socket: Socket) => {
    console.log(`Client connected: ${socket.id}`)

    // Resolve userId from verified JWT or fall back to a guest ID
    const auth = socket.data.auth as { userId: string; isGuest: boolean } | null
    const userId = auth?.userId || `guest_${nanoid(10)}`

    // If a token was provided, verify the user isn't banned
    if (auth?.userId) {
      const allowed = await assertNotBanned(auth.userId)
      if (!allowed) {
        socket.emit('error', 'Account banned')
        socket.disconnect()
        return
      }
    }
    
    // Store socket connection
    await onlineUsers.setOnline(userId, socket.id)
    
    // Broadcast updated online count
    const count = await onlineUsers.count()
    io.emit('onlineCount', count)

    // Join queue for matchmaking
    socket.on('joinQueue', async () => {
      try {
        console.log(`User ${userId} joining queue`)
        
        // Check if already in a room
        const existingRoom = await activeRooms.getUserRoom(userId)
        if (existingRoom) {
          socket.emit('error', 'Already in a chat room')
          return
        }

        // Try to find a match
        const partnerId = await findMatch(userId)
        
        if (partnerId) {
          // Found a match!
          const roomId = `room_${nanoid(12)}`
          
          // Create room in Redis
          await activeRooms.create(roomId, userId, partnerId)
          await recentMatches.add(userId, partnerId)
          
          // Get partner's socket
          const partnerSocketId = await onlineUsers.getSocketId(partnerId)
          
          // Join socket room
          socket.join(roomId)
          if (partnerSocketId) {
            io.sockets.sockets.get(partnerSocketId)?.join(roomId)
          }
          
          // Notify both users
          socket.emit('matchFound', { roomId, partnerId })
          if (partnerSocketId) {
            io.to(partnerSocketId).emit('matchFound', { roomId, partnerId: userId })
          }
          
          console.log(`Match found: ${userId} <-> ${partnerId} in room ${roomId}`)
        } else {
          // No match found, add to queue
          await matchmakingQueue.join(userId)
          socket.emit('joinedQueue')
          console.log(`User ${userId} added to queue`)
        }
      } catch (error) {
        console.error('Error joining queue:', error)
        socket.emit('error', 'Failed to join queue')
      }
    })

    // Leave queue
    socket.on('leaveQueue', async () => {
      try {
        await matchmakingQueue.leave(userId)
        socket.emit('leftQueue')
        console.log(`User ${userId} left queue`)
      } catch (error) {
        console.error('Error leaving queue:', error)
      }
    })

    // Send message
    socket.on('sendMessage', async (message: Partial<Message>) => {
      try {
        const roomId = await activeRooms.getUserRoom(userId)
        if (!roomId) {
          socket.emit('error', 'Not in a chat room')
          return
        }

        // Sanitize message content to prevent XSS
        const sanitizedContent = sanitizeMessage(message.content || '')
        if (!sanitizedContent) {
          socket.emit('error', 'Message cannot be empty')
          return
        }

        const fullMessage: Message = {
          id: message.id || `msg_${nanoid(12)}`,
          content: sanitizedContent,
          senderId: userId,
          roomId,
          timestamp: new Date(),
          status: 'delivered',
          type: 'text',
        }

        // Send to the room (including sender for confirmation)
        socket.to(roomId).emit('receiveMessage', fullMessage)
        socket.emit('messageSent', { id: fullMessage.id, status: 'delivered' })
      } catch (error) {
        console.error('Error sending message:', error)
        socket.emit('error', 'Failed to send message')
      }
    })

    // Typing indicators
    socket.on('typing', async (roomId: string) => {
      try {
        await typingState.setTyping(roomId, userId, true)
        socket.to(roomId).emit('partnerTyping', true)
      } catch (error) {
        console.error('Error setting typing:', error)
      }
    })

    socket.on('stopTyping', async (roomId: string) => {
      try {
        await typingState.setTyping(roomId, userId, false)
        socket.to(roomId).emit('partnerTyping', false)
      } catch (error) {
        console.error('Error stopping typing:', error)
      }
    })

    // Leave room
    socket.on('leaveRoom', async (roomId?: string) => {
      try {
        const currentRoom = roomId || await activeRooms.getUserRoom(userId)
        if (!currentRoom) return

        // Notify partner
        socket.to(currentRoom).emit('partnerLeft')
        
        // Leave socket room
        socket.leave(currentRoom)
        
        // Delete room from Redis
        await activeRooms.delete(currentRoom)
        
        console.log(`User ${userId} left room ${currentRoom}`)
      } catch (error) {
        console.error('Error leaving room:', error)
      }
    })

    // Next match - leave current and find new
    socket.on('nextMatch', async () => {
      try {
        // Leave current room if any
        const currentRoom = await activeRooms.getUserRoom(userId)
        if (currentRoom) {
          socket.to(currentRoom).emit('partnerLeft')
          socket.leave(currentRoom)
          await activeRooms.delete(currentRoom)
        }

        // Find new match
        const partnerId = await findMatch(userId)
        
        if (partnerId) {
          const roomId = `room_${nanoid(12)}`
          
          await activeRooms.create(roomId, userId, partnerId)
          await recentMatches.add(userId, partnerId)
          
          const partnerSocketId = await onlineUsers.getSocketId(partnerId)
          
          socket.join(roomId)
          if (partnerSocketId) {
            io.sockets.sockets.get(partnerSocketId)?.join(roomId)
            io.to(partnerSocketId).emit('matchFound', { roomId, partnerId: userId })
          }
          
          socket.emit('matchFound', { roomId, partnerId })
        } else {
          await matchmakingQueue.join(userId)
          socket.emit('joinedQueue')
        }
      } catch (error) {
        console.error('Error finding next match:', error)
        socket.emit('error', 'Failed to find next match')
      }
    })

    // Disconnect
    socket.on('disconnect', async () => {
      try {
        console.log(`Client disconnected: ${socket.id}`)
        
        // Remove from queue if waiting
        await matchmakingQueue.leave(userId)
        
        // Leave current room
        const currentRoom = await activeRooms.getUserRoom(userId)
        if (currentRoom) {
          socket.to(currentRoom).emit('partnerLeft')
          await activeRooms.delete(currentRoom)
        }
        
        // Remove from online users
        await onlineUsers.setOffline(userId, socket.id)
        
        // Broadcast updated count
        const count = await onlineUsers.count()
        io.emit('onlineCount', count)
      } catch (error) {
        console.error('Error handling disconnect:', error)
      }
    })
  })

  // Helper function to find a match
  async function findMatch(userId: string): Promise<string | null> {
    const queueSize = await matchmakingQueue.size()
    
    if (queueSize === 0) return null

    // Try to find a user that wasn't recently matched
    for (let i = 0; i < Math.min(queueSize, 10); i++) {
      const potentialMatch = await matchmakingQueue.popNextUser()
      
      if (!potentialMatch) continue
      if (potentialMatch === userId) continue
      
      // Check if recently matched
      const wasRecent = await recentMatches.wasRecentlyMatched(userId, potentialMatch)
      
      if (!wasRecent) {
        return potentialMatch
      }
      
      // Put back in queue if recently matched
      await matchmakingQueue.join(potentialMatch)
    }

    // No suitable match found
    return null
  }
}

"use client";

import { useEffect, useCallback, useRef } from "react";
import { io, Socket } from "socket.io-client";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api";
import { useAuthStore } from "@/store/auth-store";
import { useMessagingStore } from "@/store/messaging-store";
import type { Conversation, DirectMessage, ConversationPartner } from "@/types";

const SOCKET_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL ||
  process.env.NEXT_PUBLIC_WS_URL ||
  "http://localhost:3001";

type ConversationsResponse = {
  conversations: Conversation[];
  nextCursor: string | null;
};
type UnreadCountResponse = { unreadCount: number };
type MessagesResponse = {
  messages: DirectMessage[];
  nextCursor: string | null;
  partner: ConversationPartner;
};
type ConversationResponse = {
  conversation: {
    id: string;
    partner: ConversationPartner;
  };
};

export function useMessaging() {
  const socketRef = useRef<Socket | null>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const { user, accessToken, isAuthenticated, isGuest } = useAuthStore();
  const {
    conversations,
    conversationsLoading,
    conversationsError,
    hasMoreConversations,
    nextCursor,
    currentConversationId,
    currentPartner,
    messages,
    messagesLoading,
    messagesError,
    hasMoreMessages,
    messageCursor,
    partnerTyping,
    totalUnreadCount,
    setConversations,
    appendConversations,
    addConversation,
    updateConversation,
    removeConversation,
    setConversationsLoading,
    setConversationsError,
    setCurrentConversation,
    setMessages,
    prependMessages,
    addMessage,
    updateMessageByTempId,
    setMessagesLoading,
    setMessagesError,
    setPartnerTyping,
    setTotalUnreadCount,
    markConversationRead,
    clearMessages,
    clearAll,
  } = useMessagingStore();

  // Connect to messaging socket
  useEffect(() => {
    if (!isAuthenticated || isGuest || !user) return;

    const socket = io(`${SOCKET_URL}/messaging`, {
      auth: { userId: user.id, token: accessToken },
      transports: ["websocket", "polling"],
    });

    socketRef.current = socket;

    socket.on("connect", () => {
      console.log("[Messaging] Connected");
    });

    socket.on("disconnect", () => {
      console.log("[Messaging] Disconnected");
    });

    // New message received
    socket.on("new_message", (message: DirectMessage & { tempId?: string }) => {
      const { currentConversationId } = useMessagingStore.getState();

      if (message.conversationId === currentConversationId) {
        addMessage(message);
        // Mark as read if we're viewing this conversation
        socket.emit("mark_read", currentConversationId);
      }
    });

    // Message notification (when not viewing conversation)
    socket.on(
      "message_notification",
      (data: {
        conversationId: string;
        message: DirectMessage;
        senderId: string;
      }) => {
        const { currentConversationId, conversations, totalUnreadCount } =
          useMessagingStore.getState();

        // Update conversation preview
        updateConversation(data.conversationId, {
          lastMessageAt: new Date(data.message.createdAt),
          lastMessagePreview: data.message.content.slice(0, 100),
          unreadCount:
            (conversations.find((c) => c.id === data.conversationId)
              ?.unreadCount || 0) + 1,
        });

        // Increment total unread if not viewing this conversation
        if (data.conversationId !== currentConversationId) {
          setTotalUnreadCount(totalUnreadCount + 1);
          toast.info(`New message from ${data.message.sender.username}`, {
            description: data.message.content.slice(0, 100),
          });
        }
      },
    );

    // Message error
    socket.on("message_error", (data: { tempId?: string; error: string }) => {
      if (data.tempId) {
        updateMessageByTempId(data.tempId, { status: "error" });
      }
      toast.error(data.error || "Failed to send message");
    });

    // Partner typing
    socket.on(
      "partner_typing",
      (data: { conversationId: string; userId: string }) => {
        const { currentConversationId } = useMessagingStore.getState();
        if (data.conversationId === currentConversationId) {
          setPartnerTyping(true);
        }
      },
    );

    socket.on(
      "partner_stopped_typing",
      (data: { conversationId: string; userId: string }) => {
        const { currentConversationId } = useMessagingStore.getState();
        if (data.conversationId === currentConversationId) {
          setPartnerTyping(false);
        }
      },
    );

    // Messages read by partner
    socket.on(
      "messages_read",
      (data: { conversationId: string; readBy: string; readAt: Date }) => {
        // Could update message read status if we want to show read receipts
      },
    );

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [isAuthenticated, isGuest, user, accessToken]);

  // Fetch conversations
  const fetchConversations = useCallback(
    async (loadMore = false) => {
      if (!accessToken || isGuest) return;

      setConversationsLoading(true);
      try {
        const params = new URLSearchParams();
        if (loadMore && nextCursor) {
          params.set("cursor", nextCursor);
        }
        params.set("limit", "20");

        const data = await apiFetch<ConversationsResponse>(
          `/api/messaging/conversations?${params}`,
          {
            token: accessToken,
          },
        );

        if (loadMore) {
          appendConversations(data.conversations, data.nextCursor);
        } else {
          setConversations(data.conversations, data.nextCursor);
        }
      } catch (error) {
        setConversationsError(
          error instanceof Error ? error.message : "Unknown error",
        );
        toast.error(
          error instanceof Error
            ? error.message
            : "Failed to fetch conversations",
        );
      }
    },
    [accessToken, isGuest, nextCursor],
  );

  // Fetch unread count
  const fetchUnreadCount = useCallback(async () => {
    if (!accessToken || isGuest) return;

    try {
      const data = await apiFetch<UnreadCountResponse>(
        "/api/messaging/unread-count",
        {
          token: accessToken,
        },
      );
      setTotalUnreadCount(data.unreadCount);
    } catch (error) {
      console.error("[Messaging] Failed to fetch unread count:", error);
    }
  }, [accessToken, isGuest]);

  // // Open a conversation
  // const openConversation = useCallback(async (conversationId: string) => {
  //   if (!accessToken || isGuest) return

  //   setMessagesLoading(true)
  //   try {
  //     const data = await apiFetch<MessagesResponse>(`/api/messaging/conversations/${conversationId}/messages?limit=50`, {
  //       token: accessToken,
  //     })

  //     setCurrentConversation(conversationId, data.partner)
  //     setMessages(data.messages, data.nextCursor)
  //     markConversationRead(conversationId)

  //     // Join socket room
  //     socketRef.current?.emit('join_conversation', conversationId)
  //     socketRef.current?.emit('mark_read', conversationId)
  //   } catch (error) {
  //     setMessagesError(error instanceof Error ? error.message : 'Unknown error')
  //     toast.error(error instanceof Error ? error.message : 'Failed to fetch messages')
  //   }
  // }, [accessToken, isGuest])

  // Open a conversation

  const openedConversationRef = useRef<string | null>(null);
  const loadingConversationRef = useRef(false);

  const openConversation = useCallback(
    async (conversationId: string) => {
      // Prevent duplicate requests
      if (loadingConversationRef.current) return;

      // Prevent reopening same conversation repeatedly
      if (openedConversationRef.current === conversationId) return;

      // Prevent guest/no token access
      if (!accessToken || isGuest) return;

      loadingConversationRef.current = true;
      openedConversationRef.current = conversationId;

      setMessagesLoading(true);

      try {
        const data = await apiFetch<MessagesResponse>(
          `/api/messaging/conversations/${conversationId}/messages?limit=50`,
          {
            token: accessToken,
          },
        );

        setCurrentConversation(conversationId, data.partner);
        setMessages(data.messages, data.nextCursor);

        markConversationRead(conversationId);

        // Join socket room
        socketRef.current?.emit("join_conversation", conversationId);
        socketRef.current?.emit("mark_read", conversationId);
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Failed to fetch messages";

        setMessagesError(message);
        toast.error(message);

        // Allow retry if request failed
        openedConversationRef.current = null;
      } finally {
        loadingConversationRef.current = false;
        setMessagesLoading(false);
      }
    },
    [accessToken, isGuest],
  );

  // Load more messages
  const loadMoreMessages = useCallback(async () => {
    if (
      !accessToken ||
      !currentConversationId ||
      !messageCursor ||
      messagesLoading
    )
      return;

    setMessagesLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("cursor", messageCursor);
      params.set("limit", "50");

      const data = await apiFetch<MessagesResponse>(
        `/api/messaging/conversations/${currentConversationId}/messages?${params}`,
        { token: accessToken },
      );
      prependMessages(data.messages, data.nextCursor);
    } catch (error) {
      setMessagesError(
        error instanceof Error ? error.message : "Unknown error",
      );
      toast.error(
        error instanceof Error ? error.message : "Failed to fetch messages",
      );
    }
  }, [accessToken, currentConversationId, messageCursor, messagesLoading]);

  // Close current conversation
  const closeConversation = useCallback(() => {
    if (currentConversationId) {
      socketRef.current?.emit("leave_conversation", currentConversationId);
    }
    clearMessages();
  }, [currentConversationId]);

  // Start or get conversation with a user
  const startConversation = useCallback(
    async (
      targetUserId: string,
      initialMessage?: string,
    ): Promise<{
      conversationId: string;
      partner: ConversationPartner;
    } | null> => {
      if (!accessToken || isGuest) return null;

      try {
        const data = await apiFetch<ConversationResponse>(
          "/api/messaging/conversations",
          {
            method: "POST",
            token: accessToken,
            body: JSON.stringify({
              userId: targetUserId,
              message: initialMessage,
            }),
          },
        );

        // Add to conversations list
        addConversation({
          id: data.conversation.id,
          partner: data.conversation.partner,
          lastMessageAt: initialMessage ? new Date() : null,
          lastMessagePreview: initialMessage?.slice(0, 100) || null,
          unreadCount: 0,
          isArchived: false,
          createdAt: new Date(),
        });

        return {
          conversationId: data.conversation.id,
          partner: data.conversation.partner,
        };
      } catch (error) {
        console.error("[Messaging] Failed to start conversation:", error);
        toast.error(
          error instanceof Error
            ? error.message
            : "Failed to start conversation",
        );
        return null;
      }
    },
    [accessToken, isGuest],
  );

  // Send a message
  const sendMessage = useCallback(
    (content: string, type: "text" | "image" = "text") => {
      let { currentConversationId } = useMessagingStore.getState();
      if (!currentConversationId && user) {
        currentConversationId = user.id;
      }

      if (!currentConversationId || !user || !content.trim()) return;

      const tempId = `temp_${Date.now()}_${Math.random().toString(36).slice(2)}`;

      // Optimistic update
      const optimisticMessage: DirectMessage = {
        id: tempId,
        tempId,
        content,
        type,
        conversationId: currentConversationId,
        senderId: user.id,
        sender: {
          id: user.id,
          username: user.username,
          avatar: user.avatar,
        },
        createdAt: new Date(),
        status: "sending",
      };

      addMessage(optimisticMessage);

      // Update conversation preview
      updateConversation(currentConversationId, {
        lastMessageAt: new Date(),
        lastMessagePreview: content.slice(0, 100),
      });

      // Send via socket
      socketRef.current?.emit("send_message", {
        conversationId: currentConversationId,
        content,
        type,
        tempId,
      });
    },
    [currentConversationId, user],
  );

  // Typing indicator
  const startTyping = useCallback(() => {
    if (!currentConversationId) return;

    socketRef.current?.emit("typing_start", currentConversationId);

    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // Auto-stop typing after 3 seconds
    typingTimeoutRef.current = setTimeout(() => {
      stopTyping();
    }, 3000);
  }, [currentConversationId]);

  const stopTyping = useCallback(() => {
    if (!currentConversationId) return;

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }

    socketRef.current?.emit("typing_stop", currentConversationId);
  }, [currentConversationId]);

  // Delete conversation
  const deleteConversation = useCallback(
    async (conversationId: string) => {
      if (!accessToken) return false;

      try {
        await apiFetch(`/api/messaging/conversations/${conversationId}`, {
          method: "DELETE",
          token: accessToken,
        });

        removeConversation(conversationId);

        if (currentConversationId === conversationId) {
          closeConversation();
        }

        toast.success("Conversation deleted");
        return true;
      } catch (error) {
        console.error("[Messaging] Failed to delete conversation:", error);
        toast.error(
          error instanceof Error
            ? error.message
            : "Failed to delete conversation",
        );
        return false;
      }
    },
    [accessToken, currentConversationId],
  );

  // Archive conversation
  const archiveConversation = useCallback(
    async (conversationId: string, archived: boolean) => {
      if (!accessToken) return false;

      try {
        await apiFetch(
          `/api/messaging/conversations/${conversationId}/archive`,
          {
            method: "PATCH",
            token: accessToken,
            body: JSON.stringify({ archived }),
          },
        );

        updateConversation(conversationId, { isArchived: archived });
        toast.success(
          archived ? "Conversation archived" : "Conversation restored",
        );
        return true;
      } catch (error) {
        console.error("[Messaging] Failed to archive conversation:", error);
        toast.error(
          error instanceof Error
            ? error.message
            : "Failed to update conversation",
        );
        return false;
      }
    },
    [accessToken],
  );

  return {
    // State
    conversations,
    conversationsLoading,
    conversationsError,
    hasMoreConversations,
    currentConversationId,
    currentPartner,
    messages,
    messagesLoading,
    messagesError,
    hasMoreMessages,
    partnerTyping,
    totalUnreadCount,
    isConnected: socketRef.current?.connected ?? false,

    // Actions
    fetchConversations,
    fetchUnreadCount,
    openConversation,
    loadMoreMessages,
    closeConversation,
    startConversation,
    sendMessage,
    startTyping,
    stopTyping,
    deleteConversation,
    archiveConversation,
    clearAll,
  };
}

'use client'

import { useCallback, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ImagePlus, X, Loader2, AlertCircle } from 'lucide-react'
import Image from 'next/image'
import { cn } from '@/lib/utils'

const MAX_PHOTOS = 4
const MAX_OUTPUT_WIDTH = 800   // px — compressed output width cap
const QUALITY = 0.75           // JPEG compression quality (0–1)
const MAX_FILE_MB = 10         // accept up to 10 MB originals

interface ProfileImageUploadProps {
  photos: string[]
  onChange: (photos: string[]) => void
  disabled?: boolean
}

/** Compress a File to a data-URL using canvas. */
async function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      const img = new window.Image()
      img.crossOrigin = 'anonymous'
      img.onload = () => {
        const scale = Math.min(1, MAX_OUTPUT_WIDTH / img.width)
        const w = Math.round(img.width * scale)
        const h = Math.round(img.height * scale)

        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h

        const ctx = canvas.getContext('2d')
        if (!ctx) return reject(new Error('Canvas context unavailable'))
        ctx.drawImage(img, 0, 0, w, h)
        resolve(canvas.toDataURL('image/jpeg', QUALITY))
      }
      img.onerror = reject
      img.src = e.target?.result as string
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

export function ProfileImageUpload({ photos, onChange, disabled }: ProfileImageUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const canAdd = photos.length < MAX_PHOTOS

  const handleFiles = useCallback(
    async (files: FileList | null) => {
      if (!files || files.length === 0) return
      setError(null)

      const remaining = MAX_PHOTOS - photos.length
      const toProcess = Array.from(files).slice(0, remaining)

      // Validate size
      for (const f of toProcess) {
        if (f.size > MAX_FILE_MB * 1024 * 1024) {
          setError(`Each file must be under ${MAX_FILE_MB} MB.`)
          return
        }
        if (!f.type.startsWith('image/')) {
          setError('Only image files are accepted.')
          return
        }
      }

      setLoading(true)
      try {
        const compressed = await Promise.all(toProcess.map(compressImage))
        onChange([...photos, ...compressed])
      } catch {
        setError('Failed to process one or more images. Please try again.')
      } finally {
        setLoading(false)
        if (inputRef.current) inputRef.current.value = ''
      }
    },
    [photos, onChange]
  )

  const removePhoto = (index: number) => {
    onChange(photos.filter((_, i) => i !== index))
  }

  // Drag-and-drop
  const onDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault()
      if (!disabled) handleFiles(e.dataTransfer.files)
    },
    [disabled, handleFiles]
  )

  return (
    <div className="space-y-3">
      {/* Label row */}
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium">
          Photos
          <span className="ml-2 text-xs text-muted-foreground font-normal">
            {photos.length} / {MAX_PHOTOS}
          </span>
        </p>
        {photos.length > 0 && (
          <span className="text-xs text-muted-foreground">
            Compressed automatically
          </span>
        )}
      </div>

      {/* Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <AnimatePresence>
          {photos.map((src, i) => (
            <motion.div
              key={src.slice(-20) + i}
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              transition={{ duration: 0.2 }}
              className="relative aspect-square rounded-xl overflow-hidden border border-border/60 group"
            >
              <Image
                src={src}
                alt={`Profile photo ${i + 1}`}
                fill
                className="object-cover"
                sizes="(max-width: 640px) 45vw, 200px"
              />
              {/* Dark overlay on hover */}
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors duration-200" />
              {/* Remove button */}
              {!disabled && (
                <button
                  onClick={() => removePhoto(i)}
                  className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-background/80 backdrop-blur-sm flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200 hover:bg-destructive hover:text-destructive-foreground"
                  aria-label="Remove photo"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Add slot */}
        {canAdd && !disabled && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            onDrop={onDrop}
            onDragOver={(e) => e.preventDefault()}
            onClick={() => inputRef.current?.click()}
            className={cn(
              'aspect-square rounded-xl border-2 border-dashed border-border/60 flex flex-col items-center justify-center gap-2',
              'cursor-pointer hover:border-primary/60 hover:bg-primary/5 transition-colors duration-200',
              loading && 'pointer-events-none opacity-60'
            )}
          >
            {loading ? (
              <Loader2 className="w-6 h-6 text-muted-foreground animate-spin" />
            ) : (
              <>
                <ImagePlus className="w-6 h-6 text-muted-foreground" />
                <span className="text-[11px] text-muted-foreground text-center leading-tight px-2">
                  {photos.length === 0 ? 'Add photos' : 'Add more'}
                </span>
              </>
            )}
          </motion.div>
        )}

        {/* Fill empty slots with placeholder outlines for visual balance */}
        {Array.from({
          length: Math.max(0, MAX_PHOTOS - photos.length - (canAdd && !disabled ? 1 : 0)),
        }).map((_, i) => (
          <div
            key={`empty-${i}`}
            className="aspect-square rounded-xl border border-dashed border-border/30 bg-secondary/20"
          />
        ))}
      </div>

      {/* Hidden file input */}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />

      {/* Error */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="flex items-center gap-2 text-sm text-destructive"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </motion.div>
        )}
      </AnimatePresence>

      <p className="text-xs text-muted-foreground">
        Drag & drop or click to upload. Max {MAX_PHOTOS} photos, {MAX_FILE_MB} MB each. Images are compressed to save space.
      </p>
    </div>
  )
}

"use client"

import { useRef, useState } from "react"
import { ArrowLeft, ArrowRight, Maximize2, X } from "lucide-react"

export function ProjectMediaCarousel({ title, images }: { title: string; images: string[] }) {
  const viewer = useRef<HTMLDialogElement>(null)
  const [index, setIndex] = useState(0)
  const total = images.length
  const alt = `${title} photo ${index + 1} of ${total}`
  const move = (step: number) => setIndex((current) => (current + step + total) % total)
  const button = "grid size-11 place-items-center bg-black/75 text-white hover:text-[#f2c34f] focus-visible:outline-2"

  const controls = total > 1 && (
    <div className="absolute inset-x-4 bottom-4 flex items-center justify-between">
      <span aria-live="polite" className="bg-black/75 px-3 py-2 font-mono text-xs tracking-widest text-white">
        {String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
      </span>
      <div className="flex gap-px">
        <button className={button} aria-label="Previous project image" onClick={() => move(-1)}><ArrowLeft size={18} /></button>
        <button className={button} aria-label="Next project image" onClick={() => move(1)}><ArrowRight size={18} /></button>
      </div>
    </div>
  )

  return (
    <div className="absolute inset-0" onKeyDown={(event) => {
      if (event.key === "ArrowLeft") move(-1)
      if (event.key === "ArrowRight") move(1)
    }}>
      <button className="group absolute inset-0 size-full cursor-zoom-in" aria-label={`Enlarge ${alt}`} onClick={() => viewer.current?.showModal()}>
        <img src={images[index]} alt={alt} className="size-full object-cover" fetchPriority="high" />
        <span className={`${button} absolute right-4 top-4 group-hover:text-[#f2c34f]`}><Maximize2 size={17} /></span>
      </button>
      {controls}
      <dialog ref={viewer} aria-label={title + " gallery"} className="fixed inset-0 m-auto h-dvh max-h-none w-screen max-w-none bg-black/95 backdrop:bg-black/80">
        <button className={`${button} absolute right-4 top-4`} aria-label="Close gallery" onClick={() => viewer.current?.close()}><X /></button>
        <img src={images[index]} alt={alt} className="size-full object-contain py-16" />
        {controls}
      </dialog>
    </div>
  )
}

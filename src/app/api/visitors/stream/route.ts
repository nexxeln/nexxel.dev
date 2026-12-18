import { NextRequest, NextResponse } from "next/server"
import { count } from "@/lib/visitors"

export async function GET(request: NextRequest) {
  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder()
      let lastCount = -1
      let inFlight = false
      let closed = false
      let interval: ReturnType<typeof setInterval> | undefined

      const close = () => {
        if (closed) return
        closed = true
        if (interval !== undefined) {
          clearInterval(interval)
          interval = undefined
        }
        request.signal.removeEventListener("abort", close)
        controller.close()
      }

      const sendUpdate = async () => {
        if (closed || inFlight) return
        inFlight = true
        try {
          const current = await count()
          if (closed) return

          if (current !== lastCount) {
            lastCount = current
            const data = `data: ${JSON.stringify({ count: current })}\n\n`
            controller.enqueue(encoder.encode(data))
          }
        } catch (error) {
          console.error("SSE stream error:", error)
          close()
        } finally {
          inFlight = false
        }
      }

      request.signal.addEventListener("abort", close, { once: true })
      if (request.signal.aborted) {
        close()
        return
      }

      await sendUpdate()

      if (!closed) {
        interval = setInterval(() => {
          void sendUpdate()
        }, 5000)
      }
    },
  })

  return new NextResponse(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  })
}

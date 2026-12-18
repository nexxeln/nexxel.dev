import { afterEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const { countMock } = vi.hoisted(() => ({ countMock: vi.fn() }))

vi.mock("@/lib/visitors", () => ({ count: countMock }))

import { GET } from "@/app/api/visitors/stream/route"

afterEach(() => {
  vi.useRealTimers()
  countMock.mockReset()
})

describe("visitor stream", () => {
  it("does not start an overlapping poll while the previous count is pending", async () => {
    vi.useFakeTimers()
    const controller = new AbortController()
    let resolveSlowPoll: ((count: number) => void) | undefined

    countMock
      .mockResolvedValueOnce(1)
      .mockImplementationOnce(
        () =>
          new Promise<number>((resolve) => {
            resolveSlowPoll = resolve
          }),
      )
      .mockResolvedValueOnce(99)

    const response = await GET(
      new NextRequest("https://shivanandasai.xyz/api/visitors/stream", {
        signal: controller.signal,
      }),
    )
    const reader = response.body!.getReader()
    const decoder = new TextDecoder()

    const first = await reader.read()
    expect(decoder.decode(first.value)).toContain('"count":1')
    expect(countMock).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(5000)
    expect(countMock).toHaveBeenCalledTimes(2)

    await vi.advanceTimersByTimeAsync(5000)
    expect(countMock).toHaveBeenCalledTimes(2)

    resolveSlowPoll?.(2)
    const second = await reader.read()
    expect(decoder.decode(second.value)).toContain('"count":2')

    controller.abort()
    await reader.closed
  })
})

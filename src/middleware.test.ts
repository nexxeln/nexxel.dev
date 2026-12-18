import { describe, expect, it } from "vitest"
import { NextRequest } from "next/server"
import { middleware } from "./middleware"

function request(pathname: string, accept?: string) {
  const headers = new Headers()
  if (accept) headers.set("accept", accept)
  return new NextRequest(new URL(pathname, "https://shivanandasai.xyz"), {
    headers,
  })
}

describe("middleware", () => {
  it("passes /robots.txt through for markdown and JSON Accept headers", () => {
    for (const accept of ["text/markdown", "application/json"]) {
      const response = middleware(request("/robots.txt", accept))
      expect(response.status).toBe(200)
      expect(response.headers.get("x-middleware-next")).toBe("1")
      expect(response.headers.get("x-middleware-rewrite")).toBeNull()
    }
  })

  it("still negotiates markdown pages and rejects unsupported types", () => {
    const markdown = middleware(request("/about", "text/markdown"))
    expect(markdown.status).toBe(200)
    expect(markdown.headers.get("x-middleware-rewrite")).toBe(
      "https://shivanandasai.xyz/api/markdown/about",
    )

    const notAcceptable = middleware(request("/about", "application/json"))
    expect(notAcceptable.status).toBe(406)
  })
})

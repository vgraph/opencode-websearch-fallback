import { Plugin } from "@opencode/plugin"

// Порядок провайдеров: первый, который вернёт непустой результат, считается успешным.
// Любая ошибка (403, 429, 5xx, пустая выдача) — переход к следующему провайдеру.
const PROVIDER_ORDER = ["firecrawl", "tinyfish", "tavily", "exa", "parallel"] as const

export default Plugin.define({
  id: "websearch-fallback",
  async setup(ctx) {
    await ctx.websearch.transform((editor) => {
      editor.add({
        id: "fallback",
        name: "Fallback chain",
        execute: async ({ query }, { signal }) => {
          const failures: string[] = []

          for (const providerID of PROVIDER_ORDER) {
            if (signal.aborted) throw new Error("Websearch fallback chain aborted")

            try {
              const response = (await ctx.websearch.query({ query, providerID }, { signal })) as {
                providerID?: string
                results?: Array<{
                  url: string
                  title?: string
                  content?: string
                  time?: { published?: number }
                }>
                data?: {
                  results?: Array<{
                    url: string
                    title?: string
                    content?: string
                    time?: { published?: number }
                  }>
                }
              }

              const results = response?.results ?? response?.data?.results
              if (Array.isArray(results) && results.length > 0) {
                return results.map((result) => ({
                  url: result.url,
                  ...(result.title !== undefined ? { title: result.title } : {}),
                  ...(result.content !== undefined ? { content: result.content } : {}),
                  time: result.time ?? {},
                }))
              }

              failures.push(`${providerID}: empty results`)
            } catch (error) {
              const message = error instanceof Error ? error.message : String(error)
              failures.push(`${providerID}: ${message}`)
            }
          }

          throw new Error(`All websearch providers failed: ${failures.join("; ")}`)
        },
      })

      editor.default.set("fallback")
    })
  },
})

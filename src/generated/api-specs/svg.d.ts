import type AgentIndexEntry from "../../svg/svg.api"

type __Awaited<T> = T extends PromiseLike<infer U> ? __Awaited<U> : T
type __BuildApiGlobals = __Awaited<ReturnType<AgentIndexEntry['buildAPI']>>

declare global {
	const log: (...args: unknown[]) => void
	const svg: __BuildApiGlobals["svg"]
}

export {}

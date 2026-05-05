import { downloadZip, makeZip, predictLength } from "./index.ts"

;(globalThis as any).TrClientZip = { downloadZip, makeZip, predictLength }

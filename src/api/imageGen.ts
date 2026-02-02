// src/api/imageGen.ts

export interface ImageGenResult {
    src: string
    extraText?: string
    modelUsed?: string
    attempts?: number
}

function getKey(): string {
    const k = (import.meta as any).env?.VITE_OPENROUTER_API_KEY
    if (!k) throw new Error('VITE_OPENROUTER_API_KEY 未配置')
    return k
}

function pickModels(): string[] {
    // 你当前主用不稳定的模型放第一位，后面放稳定的 fallback
    const primary = (import.meta as any).env?.VITE_IMAGE_MODEL || 'google/gemini-3-pro-image-preview'
    const fallback = 'google/gemini-2.5-flash-image'
    // 去重
    return Array.from(new Set([primary, fallback]))
}

type ORImage =
    | string
    | { image_url?: { url?: string }; b64_json?: string }
    | any

function extractImageSrc(message: any): string | '' {
    const images: ORImage[] = message?.images
    if (!Array.isArray(images) || images.length === 0) return ''

    const img = images[0]
    if (img?.image_url?.url) return img.image_url.url
    if (img?.b64_json) return `data:image/png;base64,${img.b64_json}`
    if (typeof img === 'string') return img

    return ''
}

async function callOpenRouter(model: string, prompt: string, temperature: number, max_tokens: number) {
    const apiKey = getKey()

    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            model,
            messages: [{ role: 'user', content: prompt }],
            // 官方推荐：启用 image generation 用 modalities: ["image","text"] :contentReference[oaicite:1]{index=1}
            modalities: ['image', 'text'],
            temperature,
            max_tokens,
        }),
    })

    if (!res.ok) {
        throw new Error(`图片生成请求失败 ${res.status}: ${await res.text()}`)
    }

    const data = await res.json()
    const message = data?.choices?.[0]?.message
    return { data, message }
}

/**
 * 生成漫画图（单张图，可能包含四格）
 * - 解决 gemini-3-pro-image-preview 有时只返回文本的问题：
 *   1) 检测 message.images
 *   2) 重试
 *   3) 模型降级 fallback
 */
export async function generateComicImage(comicPrompt: string): Promise<ImageGenResult> {
    if (!comicPrompt?.trim()) throw new Error('comicPrompt 不能为空')

    const models = pickModels()

    // 你可以按需调整：更低温度更“听话”
    const attemptPlans = [
        { temperature: 0.4, max_tokens: 120, strictness: 1 },
        { temperature: 0.2, max_tokens: 80, strictness: 2 },
    ]

    // 注意：你之前“台词是否进图”我们已讨论过，图像模型写字不稳定。
    // 这里我不强制禁止文字，因为你可能要气泡文字。
    // 但我会强制：不要输出解释文本，必须返回 images。
    function buildPrompt(strictness: number) {
        const strictLine =
            strictness === 1
                ? 'Return an IMAGE in message.images. If you cannot, try again internally. Do not explain.'
                : 'You MUST return an IMAGE. Do not return any text-only answer. If image generation fails, still return an image.'

        return `
You are an image generator.
${strictLine}

Comic style: American superhero comic, thick ink lines, high contrast, dramatic lighting, halftone texture.
If the prompt describes a 2x2 four-panel grid, draw it as a single image with clear gutters.

Render this EXACTLY:
${comicPrompt}
`.trim()
    }

    let lastExtraText = ''
    let lastErr: any = null

    for (const model of models) {
        for (let i = 0; i < attemptPlans.length; i++) {
            const plan = attemptPlans[i]!
            const prompt = buildPrompt(plan.strictness)

            try {
                const { message } = await callOpenRouter(model, prompt, plan.temperature, plan.max_tokens)

                const extraText = (message?.content || '').trim()
                lastExtraText = extraText

                const src = extractImageSrc(message)
                if (src) {
                    return { src, extraText, modelUsed: model, attempts: i + 1 }
                }

                // 没有 images：这就是你说的“有时返回文字”
                // 让它进入重试/降级流程
                lastErr = new Error(`模型未返回 images。extraText: ${extraText || '(empty)'}`)
            } catch (e: any) {
                lastErr = e
            }
        }
    }

    // 所有模型 + 重试都失败
    throw new Error(
        `图片生成失败：模型多次仅返回文本或无 images。\n` +
        `最后一次文本：${lastExtraText || '(empty)'}\n` +
        `最后错误：${String(lastErr?.message || lastErr)}`
    )
}

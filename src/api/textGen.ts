// src/api/textGen.ts

export interface GenerateTurnParams {
    userInput: string
    memorySummary: string
    historySummary: string
    outputMode: 'four_panel_single_image' | 'single_panel'
}

export interface StoryTurnResult {
    narration: string
    comic_prompt: string
    summary_this_turn: string
    memory_update: string
    dialogues: string[]
    suggestions: string[]
}

function getKey(): string {
    const k = (import.meta as any).env?.VITE_OPENROUTER_API_KEY
    if (!k) throw new Error('VITE_OPENROUTER_API_KEY 未配置')
    return k
}

function getTextModel(): string {
    return (import.meta as any).env?.VITE_TEXT_MODEL || 'qwen/qwen-2.5-7b-instruct'
}

function safeJsonParse(raw: string) {
    try {
        return JSON.parse(raw)
    } catch {}
    const s = raw.indexOf('{')
    const e = raw.lastIndexOf('}')
    if (s >= 0 && e > s) {
        const cut = raw.slice(s, e + 1)
        return JSON.parse(cut)
    }
    throw new Error('AI 未返回有效 JSON（解析失败）')
}

// 把中文台词转成“尽量短且适合气泡”的英文大写可读文本（可选）
// 你如果坚持中文，也可以删掉这个，直接输出中文台词。但中文可读性更不稳定。
function normalizeBubbleText(t: string) {
    const s = String(t || '').trim()
    // 太长会糊，限制一下
    return s.length > 42 ? s.slice(0, 42) + '…' : s
}

export async function generateStoryTurn(params: GenerateTurnParams): Promise<StoryTurnResult> {
    const apiKey = getKey()
    const model = getTextModel()

    const { userInput, memorySummary, historySummary, outputMode } = params
    if (!userInput?.trim()) throw new Error('userInput 不能为空')

    const system = `
你是漫画编剧引擎。你必须严格遵循用户本轮输入推进剧情，并保持连续性。
你必须输出严格 JSON，禁止输出任何多余文本。
`.trim()

    const layoutRule =
        outputMode === 'four_panel_single_image'
            ? `
【画面输出模式】
- 输出是一张“4格漫画页”（2x2网格、清晰分隔线/留白gutters）。
- 台词必须画在每格的 speech bubble 里，并且文字必须清晰可读。
`
            : `
【画面输出模式】
- 输出是一张“单格漫画”画面。
- 台词必须画在 speech bubble 里，并且文字必须清晰可读。
`

    const context = `
【世界观固定设定（不可改写）】
- 地点：Gotham City
- 时代：1975
- 风格：美式超级英雄漫画，粗线条、高对比、戏剧光影、halftone 质感
- 主要角色：Batman（可出现反派，但必须与用户输入有关）

【已发生剧情摘要（不可改写，只能延续）】
- 总记忆：${memorySummary || '（空）'}
- 最近历史：${historySummary || '（无）'}

${layoutRule}
`.trim()

    // 这里的核心：要求 LLM 输出一个“可渲染的四格规范”，并把每格台词写进 prompt。
    const user = `
【用户本轮输入（必须强相关）】
${userInput}

【硬规则（必须遵守）】
1) narration：1-3句，复述并稍作美化用户输入（不新增关键剧情）
2) comic_prompt：给图片模型的“绘制指令”，必须包含：
   - 清晰说明 2x2 四格布局（若为四格）
   - Panel 1..4（或单格）每格：camera/scene/action
   - 每格必须有 speech bubble，并写入 EXACT TEXT（精确文本，不要改写）
   - 字体要求：BOLD, ALL CAPS (或中文短句)，高对比，清晰可读，字数尽量短
3) dialogues：也输出1-4句台词，用于调试（内容必须与 comic_prompt 中气泡文本一致）
4) summary_this_turn：一句话总结本轮推进
5) memory_update：把 summary_this_turn 融入 memorySummary，得到新的简短记忆（2-5句）
6) suggestions：给用户3-4个下一步行动建议，短且具体

【台词约束】
- 台词每句不超过 12 个汉字（或 8 个英文单词），否则会导致图片中文字不可读。
- 如果用户输入没有台词，你也要生成 1-2 句“贴合场景的短台词”。

【输出严格 JSON（字段必须齐全）】
{
  "narration": "...",
  "comic_prompt": "...",
  "dialogues": ["..."],
  "summary_this_turn": "...",
  "memory_update": "...",
  "suggestions": ["...", "...", "..."]
}
`.trim()

    const body: any = {
        model,
        messages: [
            { role: 'system', content: system },
            { role: 'assistant', content: context },
            { role: 'user', content: user },
        ],
        temperature: 0.35,
        max_tokens: 1000,
        response_format: { type: 'json_object' },
    }

    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
    })

    if (!res.ok) throw new Error(`文字生成失败 ${res.status}: ${await res.text()}`)

    const data = await res.json()
    const content = data?.choices?.[0]?.message?.content?.trim() || ''
    if (!content) throw new Error('文字生成失败：空响应')

    const parsed = safeJsonParse(content)

    const dialogues = Array.isArray(parsed.dialogues) ? parsed.dialogues.map((x: any) => normalizeBubbleText(String(x))) : []

    return {
        narration: String(parsed.narration || ''),
        comic_prompt: String(parsed.comic_prompt || ''),
        dialogues,
        summary_this_turn: String(parsed.summary_this_turn || ''),
        memory_update: String(parsed.memory_update || ''),
        suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions.map((x: any) => String(x)) : [],
    }
}

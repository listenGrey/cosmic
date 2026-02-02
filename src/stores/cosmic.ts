// src/stores/comic.ts
import { defineStore } from 'pinia'
import { generateStoryTurn, type StoryTurnResult } from '../api/textGen.ts'
import { generateComicImage } from '../api/imageGen.ts'

export interface ComicPage {
    id: string
    index: number
    imageSrc: string
    narration: string
    dialogues: string[]
    summaryThisTurn: string
    memoryAfterTurn: string
    rawPrompt: string
    createdAt: number
}

function uid() {
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export const useComicStore = defineStore('comic', {
    state: () => ({
        pages: [] as ComicPage[],
        currentIndex: 0,
        memorySummary:
            '这里是1975年的哥谭市，犯罪猖獗，帮派横行，唯一在与邪恶斗争的是在哥谭市罪犯间谈之色变的蝙蝠侠。此刻，蝙蝠侠站在大厦楼顶，俯瞰着黑夜中的哥谭市。',
        loading: false,
        error: null as string | null,
    }),

    getters: {
        currentPage(state) {
            return state.pages[state.currentIndex] || null
        },
        totalPages(state) {
            return state.pages.length
        },
        hasPrevious(state) {
            return state.currentIndex > 0
        },
        hasNext(state) {
            return state.currentIndex < state.pages.length - 1
        },
    },

    actions: {
        initIfEmpty() {
            if (this.pages.length > 0) return
            this.pages.push({
                id: uid(),
                index: 1,
                imageSrc: new URL('../assets/init.png', import.meta.url).toString(), // 你自己放一张 init.png
                narration:
                    '这里是1975年的哥谭市，犯罪猖獗，帮派横行，唯一在与邪恶斗争的是在哥谭市罪犯间谈之色变的蝙蝠侠。此刻，蝙蝠侠站在大厦楼顶，俯瞰着黑夜中的哥谭市。',
                dialogues: [],
                summaryThisTurn: '蝙蝠侠在楼顶俯瞰哥谭，准备调查夜色中的犯罪线索。',
                memoryAfterTurn: this.memorySummary,
                rawPrompt: 'Gotham night rooftop, Batman silhouette, American superhero comic style, thick ink lines, high contrast',
                createdAt: Date.now(),
            })
            this.currentIndex = 0
        },

        setCurrent(index: number) {
            if (index >= 0 && index < this.pages.length) {
                this.currentIndex = index
            }
        },

        setLoading(v: boolean) {
            this.loading = v
        },

        setError(msg: string | null) {
            this.error = msg
        },

        resetAll() {
            this.pages = []
            this.currentIndex = 0
            this.memorySummary =
                '这里是1975年的哥谭市，犯罪猖獗，帮派横行，唯一在与邪恶斗争的是在哥谭市罪犯间谈之色变的蝙蝠侠。此刻，蝙蝠侠站在大厦楼顶，俯瞰着黑夜中的哥谭市。'
            this.loading = false
            this.error = null
            this.initIfEmpty()
        },

        /**
         * 生成下一页：LLM -> image -> push page
         */
        async generateNext(userInput: string) {
            const input = userInput?.trim()
            if (!input) return
            if (this.loading) return

            this.setLoading(true)
            this.setError(null)

            try {
                // 1) 组装 history（用 summaryThisTurn，而不是整段 narration）
                const history = this.pages
                    .slice(-8)
                    .map((p) => `Page ${p.index}: ${p.summaryThisTurn}`)
                    .join('\n')

                // 2) 文字生成（强相关 + 返回 comic_prompt）
                const story: StoryTurnResult = await generateStoryTurn({
                    userInput: input,
                    memorySummary: this.memorySummary,
                    historySummary: history,
                    // 你现在要 4 格一张图：就在 prompt 里要求 2x2 grid
                    outputMode: 'four_panel_single_image',
                })

                // 3) 图片生成
                const img = await generateComicImage(story.comic_prompt)

                // 4) 写入 page
                const newIndex = this.pages.length + 1
                const newPage: ComicPage = {
                    id: uid(),
                    index: newIndex,
                    imageSrc: img.src,
                    narration: story.narration || `你做了：${input}`,
                    dialogues: Array.isArray(story.dialogues) ? story.dialogues : [],
                    summaryThisTurn: story.summary_this_turn || `剧情推进：${input}`,
                    memoryAfterTurn: story.memory_update || this.memorySummary,
                    rawPrompt: story.comic_prompt,
                    createdAt: Date.now(),
                }

                this.pages.push(newPage)
                this.currentIndex = this.pages.length - 1
                this.memorySummary = newPage.memoryAfterTurn
            } catch (e: any) {
                this.setError(e?.message || '生成失败')
            } finally {
                this.setLoading(false)
            }
        },
    },
})

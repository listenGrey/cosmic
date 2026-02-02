<!-- src/views/Creation.vue -->
<template>
  <div class="creation-page">
    <header class="creation-header">
      <div class="creation-header-slog">创作你的专属美漫故事</div>
      <div class="creation-header-title">Gotham City</div>
    </header>

    <div class="main-layout">
      <!-- 左栏：输入 & 叙述 -->
      <aside class="input-panel">
        <div class="input-panel-bg">NARRATION</div>

        <div v-if="store.currentPage" class="info-box">
          <p class="narration">{{ store.currentPage.summaryThisTurn }}</p>
        </div>

        <h2>YOUR INPUT</h2>

        <textarea
            v-model="userInput"
            placeholder="描述你的行动、对话或选择...&#10;例如：蝙蝠侠使用望远镜发现丧钟在与企鹅人做交易"
        ></textarea>

        <button class="generate-btn" :disabled="store.loading || !userInput.trim()" @click="onGenerate">
          {{ store.loading ? '生成中...' : 'GENERATE NEXT PANEL' }}
        </button>

        <div v-if="store.error" class="error-box">
          {{ store.error }}
        </div>

        <div class="hint-box">
          <div class="hint-title">提示</div>
          <div class="hint-text">如果剧情发散：把输入写得更具体（角色 + 动作 + 地点 + 目标）。</div>
        </div>
      </aside>

      <!-- 右栏：图片展示 -->
      <section class="creation-panel">
        <div class="comic-display">
          <div v-if="store.currentPage" class="comic-frame">
            <img :src="store.currentPage.imageSrc" alt="漫画面板" class="comic-img" />
          </div>
          <div v-else class="placeholder">加载初始场景中...</div>

          <!-- ✅ Loading 覆盖层 -->
          <div v-if="store.loading" class="loading-overlay" aria-label="Generating">
            <div class="spinner"></div>
            <div class="loading-text">生成中，可能需要5-20秒...</div>
          </div>
        </div>

        <div class="pagination">
          <button class="page-btn" :disabled="!store.hasPrevious || store.loading" @click="store.setCurrent(store.currentIndex - 1)">
            ← 上一页
          </button>
          <span class="page-info">PAGE {{ store.currentIndex + 1 }} / {{ store.totalPages || 1 }}</span>
          <button class="page-btn" :disabled="!store.hasNext || store.loading" @click="store.setCurrent(store.currentIndex + 1)">
            下一页 →
          </button>
          <button
              class="page-btn export-btn"
              :disabled="store.loading || !store.pages?.length"
              @click="exportPdf"
          >
            将所有漫画导出为 PDF
          </button>

        </div>

      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { jsPDF } from 'jspdf'
import { useComicStore } from '../stores/cosmic.ts'

const store = useComicStore()
const userInput = ref('')

onMounted(() => {
  store.initIfEmpty()
})

async function onGenerate() {
  const input = userInput.value.trim()
  if (!input) return
  await store.generateNext(input)
  if (!store.error) userInput.value = ''
}

async function urlToDataURL(url: string): Promise<string> {
  // dataURL 直接返回
  if (url.startsWith('data:image/')) return url

  // 远程 URL：拉成 blob 再转 dataURL（更稳）
  const res = await fetch(url, { mode: 'cors' })
  if (!res.ok) throw new Error(`图片拉取失败: ${res.status}`)
  const blob = await res.blob()

  return await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('图片转 dataURL 失败'))
    reader.readAsDataURL(blob)
  })
}

async function getImageSize(dataUrl: string): Promise<{ w: number; h: number }> {
  return await new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight })
    img.onerror = () => reject(new Error('图片加载失败（可能跨域/CORS）'))
    img.src = dataUrl
  })
}

function fitToPage(
    imgW: number,
    imgH: number,
    pageW: number,
    pageH: number,
    margin: number
) {
  const maxW = pageW - margin * 2
  const maxH = pageH - margin * 2
  const scale = Math.min(maxW / imgW, maxH / imgH)
  const w = imgW * scale
  const h = imgH * scale
  const x = (pageW - w) / 2
  const y = (pageH - h) / 2
  return { x, y, w, h }
}

async function exportPdf() {
  try {
    // 你 store 里叫 pages；每页里图片字段你有两种写法：src 或 imageSrc
    const pages = store.pages || []
    if (!pages.length) return

    // A4 竖版（pt）
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' })
    const pageW = pdf.internal.pageSize.getWidth()
    const pageH = pdf.internal.pageSize.getHeight()
    const margin = 24

    // 逐页处理
    for (let i = 0; i < pages.length; i++) {
      const p = pages[i] as any
      const src = p.src || p.imageSrc
      if (!src) continue

      // 先转成 dataURL（避免直接 URL 的兼容问题）
      const dataUrl = await urlToDataURL(src)

      // 获取原图尺寸，等比缩放铺满 A4
      const { w: imgW, h: imgH } = await getImageSize(dataUrl)
      const { x, y, w, h } = fitToPage(imgW, imgH, pageW, pageH, margin)

      if (i > 0) pdf.addPage()

      // 判定格式：png/jpg
      const isPng = dataUrl.startsWith('data:image/png')
      const format = isPng ? 'PNG' : 'JPEG'

      pdf.addImage(dataUrl, format as any, x, y, w, h)
    }

    const filename = `comic_${new Date().toISOString().slice(0, 10)}.pdf`
    pdf.save(filename)
  } catch (err: any) {
    // 最常见失败原因：图片 URL 没 CORS，fetch/canvas 被拦
    const msg = err?.message || '导出失败'
    alert(
        `${msg}\n\n如果你的图片是远程 URL，服务端必须允许跨域访问（CORS），否则浏览器无法把图塞进 PDF。`
    )
  }
}
</script>

<style scoped>
.creation-page {
  min-height: 100vh;
  background: linear-gradient(to bottom, #0f0c29, #302b63, #24243e);
  color: white;
  font-family: 'Arial', sans-serif;
}

.creation-header {
  padding: 20px;
  text-align: center;
  background: rgba(0, 0, 0, 0.6);
  border-bottom: 8px solid #ffde00;
  display: flex;
  align-items: center;
  gap: 16px;
}

.creation-header-title {
  font-size: 2rem;
  margin: 0;
  color: #ffde00;
  text-shadow: 6px 6px 0 #000;
  flex: 1;
  font-weight: bold;
}

.creation-header-slog {
  font-size: 1rem;
  color: #ccc;
  font-weight: bold;
}

.main-layout {
  display: flex;
  flex-direction: column;
  padding: 15px 50px;
  gap: 50px;
  max-width: 1920px;
  margin: 0 auto;
}

@media (min-width: 992px) {
  .main-layout {
    flex-direction: row;
  }
}

.input-panel {
  background: #1a1a2e;
  border: 6px solid #ff0000;
  border-radius: 16px;
  padding: 30px;
  box-shadow: 0 15px 30px rgba(0, 0, 0, 0.6);
  width: 35%;
}

.input-panel-bg {
  font-size: 2.5rem;
  color: #0066ff;
  margin: 0 0 20px 0;
  text-shadow: 3px 3px 0 #000;
  font-weight: bold;
}

.input-panel h2 {
  font-size: 2.5rem;
  color: #ff0000;
  margin: 20px 0 20px 0;
  text-shadow: 3px 3px 0 #000;
}

.input-panel textarea {
  width: -webkit-fill-available;
  min-height: 120px;
  background: #0f0f1f;
  border: 3px solid #ffde00;
  border-radius: 12px;
  padding: 16px;
  color: white;
  font-size: 1.2rem;
  resize: none;
}

.generate-btn {
  width: 100%;
  margin-top: 24px;
  padding: 18px;
  background: #ff0000;
  color: white;
  font-size: 1.5rem;
  font-weight: bold;
  border: 6px solid #fff;
  border-radius: 16px;
  cursor: pointer;
  box-shadow: 0 10px 0 #000;
  transition: all 0.2s;
}
.generate-btn:hover:not(:disabled) {
  transform: translateY(-4px);
  box-shadow: 0 14px 0 #000;
}
.generate-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.creation-panel {
  width: 65%;
}


.comic-display {
  background: #111;
  border: 8px solid #ffde00;
  border-radius: 16px;
  overflow: hidden;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.8);
}

.comic-img {
  width: 100%;
  height: auto;
  display: block;
}

.placeholder {
  padding: 100px 20px;
  text-align: center;
  font-size: 1.6rem;
  color: #888;
}

/* ✅ 覆盖层：暗色遮罩 + 居中 */
.loading-overlay {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.55);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  z-index: 10;
}

/* ✅ 圆圈 spinner */
.spinner {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  border: 6px solid rgba(255, 222, 0, 0.35);
  border-top-color: #ffde00;
  animation: spin 0.9s linear infinite;
}

.loading-text {
  font-size: 1.2rem;
  font-weight: bold;
  color: #ffde00;
  text-shadow: 2px 2px 0 #000;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.info-box {
  background: #1a1a2e;
  padding: 18px;
  border-radius: 12px;
  border: 4px solid #0066ff;
}

.narration {
  font-size: 1.2rem;
  line-height: 1.6em;
  color: #ffde00;
  margin: 0;
}

.dialogues {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px dashed rgba(255, 255, 255, 0.2);
}
.dialogue-line {
  font-size: 1.1rem;
  color: #fff;
  margin: 8px 0 0;
}

.pagination {
  margin-top: 18px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.page-btn {
  padding: 12px 28px;
  background: #0066ff;
  color: white;
  border: none;
  border-radius: 12px;
  font-size: 1.1rem;
  cursor: pointer;
}
.page-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.page-info {
  font-size: 1.3rem;
  font-weight: bold;
  color: #ffde00;
}

.error-box {
  margin-top: 16px;
  padding: 12px 14px;
  border: 2px solid #ff5a5a;
  background: rgba(255, 0, 0, 0.15);
  border-radius: 10px;
  color: #ffd3d3;
  font-size: 1rem;
}

.hint-box {
  margin-top: 16px;
  padding: 12px 14px;
  border: 2px solid rgba(255, 222, 0, 0.6);
  background: rgba(255, 222, 0, 0.08);
  border-radius: 10px;
}
.hint-title {
  color: #ffde00;
  font-weight: bold;
  margin-bottom: 6px;
}
.hint-text {
  color: #ddd;
  font-size: 0.95rem;
}

.export-btn {
  background: #ffde00;
  color: #000;
  font-weight: bold;
}
.export-btn:disabled {
  opacity: 0.6;
}

</style>

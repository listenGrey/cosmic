<!-- src/views/Home.vue -->
<template>
  <div class="home-page">
    <header class="header">
      <h1 class="title">COMIC CO-CREATOR AI</h1>
      <p class="subtitle">用AI一起创作属于你的美漫故事</p>
    </header>

    <main class="main-content">
      <div class="card-container" @click="goToCreation">
        <div class="card">
          <img
              :src="bg1"
              alt="场景封面"
              class="card-image"
          />
          <div class="card-overlay">
            <h2 class="card-title">Gotham City</h2>
            <p class="card-desc">重返哥谭市，罪恶都市上空的正义之剑！</p>
            <button class="start-btn">开始创作 →</button>
          </div>
        </div>
      </div>
    </main>

    <footer class="footer">
      目前仅支持一个场景 · 更多精彩故事即将上线
    </footer>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'

const router = useRouter()

const bg1 = "./cover.png"

function goToCreation() {
  router.push('/creation')
}
</script>

<style scoped>
.home-page {
  min-height: 100vh;
  background: linear-gradient(to bottom, #0f0c29, #302b63, #24243e);
  color: white;
  font-family: 'Arial Black', Arial, sans-serif;
  display: flex;
  flex-direction: column;
}

.header {
  padding: 20px;
  text-align: center;
  background: rgba(0, 0, 0, 0.6);
  border-bottom: 8px solid #ffde00;
}

.title {
  font-size: 5rem;
  margin: 0;
  color: #ffde00;
  text-shadow: 6px 6px 0 #ff0000, 12px 12px 0 #0066ff;
  letter-spacing: 4px;
}

.subtitle {
  font-size: 1.8rem;
  margin-top: 16px;
  color: #ccc;
}

.main-content {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.card-container {
  cursor: pointer;
  transition: transform 0.3s ease;
  max-width: 500px;
  width: 100%;
}

.card-container:hover {
  transform: scale(1.05);
}

.card {
  position: relative;
  border: 8px solid #ffde00;
  border-radius: 16px;
  overflow: hidden;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.8);
  background: #111;
}

.card-image {
  width: 100%;
  height: auto;
  display: block;
}

.card-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(to top, rgba(0,0,0,0.9) 30%, transparent 70%);
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  padding: 30px;
}

.card-title {
  font-size: 2.5rem;
  margin: 0 0 50px;
  color: #ffde00;
  text-shadow: 4px 4px 0 #000;
}

.card-desc {
  font-size: 1.3rem;
  margin: 0 0 20px;
}

.start-btn {
  background: #ff0000;
  color: white;
  border: none;
  padding: 0 40px;
  font-size: 1.6rem;
  font-weight: bold;
  border-radius: 12px;
  cursor: pointer;
  border: 4px solid #fff;
  box-shadow: 0 8px 0 #000;
  transition: all 0.2s;
}

.start-btn:hover {
  transform: translateY(-4px);
  box-shadow: 0 12px 0 #000;
}

.footer {
  padding: 32px;
  text-align: center;
  color: #888;
  font-size: 1.2rem;
  border-top: 4px solid #0066ff;
}
</style>

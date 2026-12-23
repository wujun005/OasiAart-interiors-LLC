<template>
  <div class="compact-home-banner" :class="{ 'compact-home-banner--artwork': imageOnly }">
    <component
      :is="interactive && (image || imageOnly) ? 'button' : 'div'"
      class="compact-home-banner__media"
      :type="interactive && (image || imageOnly) ? 'button' : undefined"
      :aria-label="interactive && (image || imageOnly) ? alt || title || action : undefined"
      @click="interactive && emit('image', $event)"
    >
      <img
        v-if="image"
        class="compact-home-banner__image"
        :src="image"
        :alt="imageOnly && !interactive ? alt || '' : ''"
        :style="{ objectPosition: imagePosition }"
        :fetchpriority="priority ? 'high' : 'auto'"
        draggable="false"
      />
      <span v-else-if="imageOnly && !interactive && alt" class="compact-home-banner__placeholder">
        {{ alt }}
      </span>
    </component>

    <div v-if="!imageOnly" class="compact-home-banner__copy">
      <p v-if="eyebrow" class="compact-home-banner__eyebrow" :title="eyebrow">{{ eyebrow }}</p>
      <component v-if="title || accent" :is="interactive ? 'h1' : 'p'" class="compact-home-banner__title">
        <span
          v-if="title"
          :class="{ 'compact-home-banner__title-part--single': accent }"
          :title="title"
        >{{ title }}</span>
        <span v-if="accent" class="compact-home-banner__title-part--single" :title="accent">{{ accent }}</span>
      </component>
      <p v-if="description" class="compact-home-banner__description" :title="description">{{ description }}</p>
      <p v-if="offer" class="compact-home-banner__offer" :title="offer">{{ offer }}</p>
      <component
        v-if="action"
        :is="interactive ? 'button' : 'span'"
        class="compact-home-banner__cta"
        :type="interactive ? 'button' : undefined"
        @click="interactive && emit('action')"
      >
        <span class="compact-home-banner__cta-label" :title="action">{{ action }}</span>
        <span aria-hidden="true">→</span>
      </component>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  image?: string
  alt?: string
  eyebrow?: string
  title?: string
  accent?: string
  description?: string
  offer?: string
  action?: string
  imagePosition?: string
  imageOnly?: boolean
  interactive?: boolean
  priority?: boolean
}>()

const emit = defineEmits<{ action: []; image: [event: MouseEvent] }>()
</script>

<style scoped>
.compact-home-banner {
  --banner-ink: #0a1c31;
  --banner-gold: #d3ac75;
  --banner-fade-angle: 90deg;
  position: relative;
  isolation: isolate;
  display: flex;
  align-items: center;
  min-height: 9.375rem;
  width: 100%;
  box-sizing: border-box;
  overflow: hidden;
  border-radius: 1rem;
  background: var(--banner-ink);
  color: #fff;
  text-align: start;
}

.compact-home-banner:dir(rtl) { --banner-fade-angle: 270deg; }

.compact-home-banner__media {
  position: absolute;
  inset-block: 0;
  inset-inline-start: auto;
  inset-inline-end: 0;
  width: 50%;
  overflow: hidden;
  border: 0;
  padding: 0;
  background: transparent;
}

.compact-home-banner__media::after {
  position: absolute;
  inset: 0;
  background: linear-gradient(var(--banner-fade-angle), var(--banner-ink), rgb(10 28 49 / 45%) 20%, transparent 39%);
  content: '';
  pointer-events: none;
}

.compact-home-banner__image {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 58% center;
}

.compact-home-banner__copy {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  width: 57%;
  min-width: 0;
  box-sizing: border-box;
  padding: 0.75rem 0.625rem 0.75rem 1rem;
}

.compact-home-banner__copy p,
.compact-home-banner__title {
  max-width: 100%;
  margin: 0;
}

.compact-home-banner__eyebrow,
.compact-home-banner__description,
.compact-home-banner__offer {
  overflow: hidden;
  font-size: 0.6875rem;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.compact-home-banner__eyebrow {
  color: var(--banner-gold);
  font-weight: 700;
  letter-spacing: 0.065em;
  text-transform: uppercase;
}

.compact-home-banner__title {
  font-family: var(--hourx-client-heading-font, inherit);
  font-size: 1.125rem;
  font-weight: 700;
  line-height: 1.16;
  letter-spacing: -0.02em;
}

.compact-home-banner__eyebrow + .compact-home-banner__title {
  margin-top: 0.3125rem;
}

.compact-home-banner__title span {
  display: -webkit-box;
  overflow: hidden;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.compact-home-banner__title .compact-home-banner__title-part--single {
  display: block;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.compact-home-banner__copy .compact-home-banner__description {
  margin-top: 0.25rem;
  color: #e3e7ed;
}

.compact-home-banner__copy .compact-home-banner__offer {
  margin-top: 0.25rem;
  color: var(--banner-gold);
  font-size: 0.75rem;
  font-weight: 700;
}

.compact-home-banner__cta {
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  min-height: 2.375rem;
  max-width: 100%;
  box-sizing: border-box;
  margin-top: 0.5rem;
  border: 0;
  border-radius: 0.5rem;
  padding: 0.375rem 0.625rem;
  background: #f6f3ee;
  color: var(--banner-ink);
  font: inherit;
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 1.2;
  text-align: start;
  pointer-events: auto;
}

.compact-home-banner__cta-label {
  min-width: 0;
  display: -webkit-box;
  overflow: hidden;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

button.compact-home-banner__cta,
button.compact-home-banner__media {
  cursor: pointer;
}

button.compact-home-banner__cta:focus-visible,
button.compact-home-banner__media:focus-visible {
  outline: 2px solid var(--banner-gold);
  outline-offset: -3px;
}

.compact-home-banner--artwork .compact-home-banner__media {
  inset: 0;
  width: 100%;
}

.compact-home-banner--artwork .compact-home-banner__media::after {
  content: none;
}

.compact-home-banner--artwork .compact-home-banner__image {
  object-fit: contain;
  object-position: center;
}

.compact-home-banner__placeholder {
  display: grid;
  place-items: center;
  height: 100%;
  padding: 1rem;
}
</style>

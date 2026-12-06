<template>
  <div class="home-booking-guide" :class="{ 'home-booking-guide--with-reasons': showReasons }">
    <section class="booking-guide__panel booking-guide__panel--steps" aria-labelledby="home-booking-guide-title">
      <h2 id="home-booking-guide-title">{{ t("client.home.bookingGuide.title") }}</h2>
      <ol class="booking-guide__steps" role="list">
        <li v-for="step in steps" :key="step.key" class="booking-guide__step">
          <span class="booking-guide__step-icon" aria-hidden="true">
            <img :src="step.icon" alt="" width="20" height="20" />
          </span>
          <h3>{{ t(`client.home.bookingGuide.steps.${step.key}.title`) }}</h3>
          <p>{{ t(`client.home.bookingGuide.steps.${step.key}.hint`) }}</p>
        </li>
      </ol>
    </section>

    <section v-if="showReasons" id="join-us" class="booking-guide__panel booking-guide__panel--reasons" aria-labelledby="home-booking-reasons-title">
      <h2 id="home-booking-reasons-title">{{ t("client.home.bookingGuide.whyTitle") }}</h2>
      <ul class="booking-guide__reasons" role="list">
        <li v-for="reason in reasons" :key="reason.key" class="booking-guide__reason">
          <component :is="reason.icon" aria-hidden="true" />
          <span>{{ t(`client.home.bookingGuide.reasons.${reason.key}`) }}</span>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup lang="ts">
import { Clock, List, Location } from "@element-plus/icons-vue"
import { useI18n } from "vue-i18n"
import chooseIcon from "@/assets/images/client/icon6.svg?url"
import confirmIcon from "@/assets/images/client/icon5.svg?url"
import paymentIcon from "@/assets/images/client/Icon4.svg?url"

defineProps<{ showReasons?: boolean }>()

const { t } = useI18n({ useScope: "global" })

const steps = [
  { key: "choose", icon: chooseIcon },
  { key: "confirm", icon: confirmIcon },
  { key: "pay", icon: paymentIcon },
]

const reasons = [
  { key: "dubai", icon: Location },
  { key: "times", icon: Clock },
  { key: "visits", icon: List },
]
</script>

<style scoped>
.home-booking-guide {
  display: grid;
  gap: 12px;
  width: min(1200px, calc(100% - 32px));
  margin: clamp(16px, 3vw, 32px) auto 0;
}

.booking-guide__panel {
  min-width: 0;
  padding: clamp(12px, 3.5vw, 22px);
  border: 1px solid transparent;
  border-radius: 16px;
}

.booking-guide__panel--steps {
  background: var(--hourx-client-text);
  color: #fff;
}

.booking-guide__panel--reasons {
  border-color: var(--hourx-client-border);
  background: #fff;
  color: var(--hourx-client-text);
}

.booking-guide__panel h2 {
  margin: 0;
  font: 700 clamp(1.0625rem, 2vw, 1.25rem) / 1.25 var(--hourx-client-heading-font);
  letter-spacing: -0.015em;
  text-align: start;
}

.booking-guide__steps,
.booking-guide__reasons {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin: 12px 0 0;
  padding: 0;
  list-style: none;
  text-align: center;
}

.booking-guide__step {
  --connector-width: clamp(12px, 8vw, 38px);
  position: relative;
  min-width: 0;
  padding-inline: 4px;
}

.booking-guide__step + .booking-guide__step::before {
  position: absolute;
  inset-block-start: 18px;
  inset-inline-start: calc(var(--connector-width) / -2);
  width: var(--connector-width);
  height: 1px;
  background: rgb(255 255 255 / 30%);
  content: "";
}

.booking-guide__step-icon {
  display: grid;
  width: 36px;
  height: 36px;
  margin: 0 auto 6px;
  place-items: center;
  border: 1px solid rgb(184 154 114 / 45%);
  border-radius: 10px;
  background: rgb(184 154 114 / 18%);
}

.booking-guide__step-icon img {
  display: block;
  object-fit: contain;
}

.booking-guide__step h3,
.booking-guide__reason span {
  margin: 0;
  font-size: 0.8125rem;
  font-weight: 650;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

.booking-guide__step p {
  margin: 3px 0 0;
  color: var(--hourx-client-on-dark);
  font-size: 0.75rem;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

.booking-guide__reason {
  display: grid;
  min-width: 0;
  align-content: center;
  justify-items: center;
  gap: 5px;
  padding-inline: 5px;
}

.booking-guide__reason + .booking-guide__reason {
  border-inline-start: 1px solid var(--hourx-client-border);
}

.booking-guide__reason svg {
  display: block;
  width: 20px;
  height: 20px;
  color: #8f7230;
}

@media (min-width: 841px) {
  .home-booking-guide {
    width: min(1200px, calc(100% - 48px));
  }

  .home-booking-guide--with-reasons {
    grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
    gap: 16px;
  }

  .booking-guide__reasons {
    margin-top: 18px;
  }

  .booking-guide__step h3,
  .booking-guide__reason span {
    font-size: 0.9375rem;
  }

  .booking-guide__step p {
    font-size: 0.8125rem;
  }
}
</style>

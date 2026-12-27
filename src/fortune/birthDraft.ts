import { computed, reactive } from 'vue';
import { useAppStore } from 'src/stores/app-store';

export interface BirthDraft {
  year: number;
  month: number;
  day: number;
  hour: number | null;
  gender: 'M' | 'F' | null;
}

let shared: BirthDraft | null = null;

export function useBirthDraft() {
  if (!shared) {
    const prev = useAppStore().birth;
    shared = reactive<BirthDraft>({
      year: prev?.year ?? 1995,
      month: prev?.month ?? 6,
      day: prev?.day ?? 15,
      hour: prev?.hour ?? 6,
      gender: null,
    });
  }
  const draft = shared;
  const daysIn = computed(() => new Date(draft.year, draft.month, 0).getDate());
  return { draft, daysIn };
}

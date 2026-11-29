export type CampusBuildingCategory =
  | 'academic'
  | 'hostel'
  | 'lab'
  | 'mess'
  | 'sports'
  | 'other';

export interface CategoryColors {
  fillDay: string;
  fillNight: string;
  topDay: string;
  topNight: string;
  accent: string;
}

export const CAMPUS_CATEGORY_COLORS: Record<CampusBuildingCategory, CategoryColors> = {
  academic: {
    fillDay: '#e8e4dc',    // Light warm grey
    fillNight: '#334155',
    topDay: '#f3f0ea',
    topNight: '#475569',
    accent: '#38bdf8',
  },
  hostel: {
    fillDay: '#cbd5e1',    // Soft blue-grey
    fillNight: '#283548',
    topDay: '#dce4ee',
    topNight: '#3b4c66',
    accent: '#ec4899',
  },
  lab: {
    fillDay: '#99f6e4',    // Muted teal
    fillNight: '#115e59',
    topDay: '#ccfbf1',
    topNight: '#0f766e',
    accent: '#14b8a6',
  },
  mess: {
    fillDay: '#fed7aa',    // Light orange
    fillNight: '#7c2d12',
    topDay: '#ffedd5',
    topNight: '#9a3412',
    accent: '#f97316',
  },
  sports: {
    fillDay: '#bbf7d0',    // Pale green
    fillNight: '#14532d',
    topDay: '#dcfce7',
    topNight: '#166534',
    accent: '#10b981',
  },
  other: {
    fillDay: '#e2e8f0',
    fillNight: '#1e293b',
    topDay: '#f1f5f9',
    topNight: '#334155',
    accent: '#06b6d4',
  },
};

export const SELECTED_DESTINATION_COLOR = {
  fill: '#f59e0b',
  stroke: '#fbbf24',
  glow: 'rgba(245, 158, 11, 0.45)',
};

export function classifyBuildingCategory(name: string, props?: any): CampusBuildingCategory {
  const lower = (name || '').toLowerCase();
  const cat = String(props?.category || props?.['building:category'] || '').toLowerCase();

  if (lower.includes('mess') || lower.includes('annapurna') || lower.includes('dining') || lower.includes('cafe') || cat.includes('food')) {
    return 'mess';
  }
  if (lower.includes('lab') || lower.includes('x-lab') || lower.includes('xlab') || lower.includes('jc bose')) {
    return 'lab';
  }
  if (
    lower.includes('hostel') ||
    lower.includes('ganga') ||
    lower.includes('vedavathi') ||
    lower.includes('brahmaputra') ||
    lower.includes('saraswathi') ||
    lower.includes('teesta') ||
    lower.includes('teestha') ||
    lower.includes('krishna') ||
    lower.includes('godavari') ||
    lower.includes('narmada') ||
    lower.includes('yamuna') ||
    lower.includes('kaveri') ||
    cat.includes('hostel')
  ) {
    return 'hostel';
  }
  if (lower.includes('sport') || lower.includes('gym') || lower.includes('court') || lower.includes('stadium') || cat.includes('sport')) {
    return 'sports';
  }
  if (
    lower.includes('block') ||
    lower.includes('sr ') ||
    lower.includes('v block') ||
    lower.includes('homi') ||
    lower.includes('raman') ||
    lower.includes('nab') ||
    lower.includes('academic') ||
    lower.includes('office') ||
    cat.includes('academic')
  ) {
    return 'academic';
  }
  return 'other';
}

export function isMajorCampusLandmark(name: string): boolean {
  const lower = (name || '').toLowerCase();
  return (
    lower.includes('sr block') ||
    lower.includes('v block') ||
    lower.includes('vikram') ||
    lower.includes('homi') ||
    lower.includes('cv raman') ||
    lower.includes('nab') ||
    lower.includes('new academic') ||
    lower.includes('ganga') ||
    lower.includes('vedavathi') ||
    lower.includes('brahmaputra') ||
    lower.includes('saraswathi') ||
    lower.includes('teesta') ||
    lower.includes('teestha') ||
    lower.includes('annapurna') ||
    lower.includes('x-lab') ||
    lower.includes('krishna') ||
    lower.includes('yamuna')
  );
}

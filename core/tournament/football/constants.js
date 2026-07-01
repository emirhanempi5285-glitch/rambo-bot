export const FIRST_PLAYOFF_ID = 73;
export const LAST_GROUP_ID = 72;
export const MAX_GROUP_STAGE_ID = LAST_GROUP_ID;
export const R32_MATCH_IDS = Array.from({ length: 16 }, (_, i) => FIRST_PLAYOFF_ID + i);

export const STAGE_STAKES = [
  { minId: 1, maxId: 72, stake: 10 },
  { minId: 73, maxId: 88, stake: 10 },
  { minId: 89, maxId: 96, stake: 15 },
  { minId: 97, maxId: 100, stake: 20 },
  { minId: 101, maxId: 102, stake: 30 },
  { minId: 103, maxId: 104, stake: 50 },
];

export const KNOCKOUT_ROUNDS = [
  { name: 'Vòng 32', prerequisite: { min: 1, max: LAST_GROUP_ID }, targets: { min: 73, max: 88 } },
  { name: 'Vòng 16', prerequisite: { min: 73, max: 88 }, targets: { min: 89, max: 96 } },
  { name: 'Tứ kết', prerequisite: { min: 89, max: 96 }, targets: { min: 97, max: 100 } },
  { name: 'Bán kết', prerequisite: { min: 97, max: 100 }, targets: { min: 101, max: 102 } },
  { name: 'Tranh 3 & Chung kết', prerequisite: { min: 101, max: 102 }, targets: { min: 103, max: 104 } },
];

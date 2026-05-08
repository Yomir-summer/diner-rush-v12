
import React from 'react';
import { FoodType, Food, VIPProfile, StaffRole, Rarity, StaffMember } from './types';
import { Utensils, Coffee, Beef, Soup, Pizza, Drumstick, Fish, Gem } from 'lucide-react';

export const FOOD_NAMES: Record<FoodType, string> = {
  [FoodType.DRINK]: '饮料',
  [FoodType.BURGER]: '汉堡',
  [FoodType.RAMEN]: '拉面',
  [FoodType.SUSHI]: '寿司',
  [FoodType.PIZZA]: '披萨',
  [FoodType.STEAK]: '牛排',
  [FoodType.LOBSTER]: '龙虾',
  [FoodType.CAVIAR]: '鱼子酱',
};

export const FOOD_DATA: Record<FoodType, Food> = {
  [FoodType.DRINK]: { type: FoodType.DRINK, color: '#00E5FF', price: 10 }, // Blue
  [FoodType.BURGER]: { type: FoodType.BURGER, color: '#00E5FF', price: 20 }, // Blue
  [FoodType.RAMEN]: { type: FoodType.RAMEN, color: '#603BFF', price: 50 }, // Purple
  [FoodType.SUSHI]: { type: FoodType.SUSHI, color: '#603BFF', price: 80 }, // Purple
  [FoodType.PIZZA]: { type: FoodType.PIZZA, color: '#603BFF', price: 150 }, // Purple
  [FoodType.STEAK]: { type: FoodType.STEAK, color: '#FFD700', price: 300 }, // Gold
  [FoodType.LOBSTER]: { type: FoodType.LOBSTER, color: '#FFD700', price: 600 }, // Gold
  [FoodType.CAVIAR]: { type: FoodType.CAVIAR, color: '#FFD700', price: 1200 }, // Gold
};

export const FOOD_ICONS: Record<FoodType, React.ReactNode> = {
  [FoodType.DRINK]: <img src="/UI/yinliao01.png" alt="饮料" style={{ width: 74, height: 74, objectFit: 'contain' }} draggable={false} />,
  [FoodType.BURGER]: <img src="/UI/hanbao01.png" alt="汉堡" style={{ width: 74, height: 74, objectFit: 'contain' }} draggable={false} />,
  [FoodType.RAMEN]: <img src="/UI/lamian01.png" alt="拉面" style={{ width: 74, height: 74, objectFit: 'contain' }} draggable={false} />,
  [FoodType.SUSHI]: <img src="/UI/shousi01.png" alt="寿司" style={{ width: 74, height: 74, objectFit: 'contain' }} draggable={false} />,
  [FoodType.PIZZA]: <img src="/UI/pisha01.png" alt="披萨" style={{ width: 74, height: 74, objectFit: 'contain' }} draggable={false} />,
  [FoodType.STEAK]: <img src="/UI/niupai01.png" alt="牛排" style={{ width: 74, height: 74, objectFit: 'contain' }} draggable={false} />,
  [FoodType.LOBSTER]: <img src="/UI/longxia01.png" alt="龙虾" style={{ width: 74, height: 74, objectFit: 'contain' }} draggable={false} />,
  [FoodType.CAVIAR]: <img src="/UI/yuzijiang01.png" alt="鱼子酱" style={{ width: 74, height: 74, objectFit: 'contain' }} draggable={false} />,
};

export const INITIAL_SEATS = 4;
export const MAX_SEATS = 8;
export const DAY_DURATION = 90;
export const BASE_PATIENCE = 30;

export const UPGRADES = {
  NEW_TABLE: { id: 'table', name: '扩建餐厅', cost: (level: number) => 100 * level, description: '增加更多餐厅座位' },
  DECOR: { id: 'decor', name: '餐厅涂鸦', cost: (level: number) => 150 * level, description: '用街头涂鸦装点餐厅，增加小费收入' },
  NEW_RECIPE: { id: 'recipe', name: '解锁新菜单', cost: (level: number) => 200 * level, description: '解锁极具视觉冲击力的极速餐厅美食' }
};

export const STAFF_NAMES = ["响", "刺冠", "海胆", "埃方索", "武波", "芙劳", "毕斯克", "安妮", "库雷蒙", "艾迪", "杰拉", "翠丝"];

export const generateRandomStaff = (role: StaffRole): StaffMember => {
  const rarities = [Rarity.N, Rarity.R, Rarity.SR];
  const weights = [70, 25, 5];
  const rand = Math.random() * 100;
  let cumulative = 0;
  let rarity = Rarity.N;
  for (let i = 0; i < weights.length; i++) {
    cumulative += weights[i];
    if (rand <= cumulative) {
      rarity = rarities[i];
      break;
    }
  }

  const name = STAFF_NAMES[Math.floor(Math.random() * STAFF_NAMES.length)];
  const statsMultiplier = rarity === Rarity.SR ? 2.5 : rarity === Rarity.R ? 1.5 : 1.0;
  
  return {
    id: Math.random().toString(36).substr(2, 9),
    name: `${name} (${rarity})`,
    role,
    rarity,
    hiringCost: Math.floor(50 * statsMultiplier * (role === StaffRole.CHEF ? 1.2 : 1)),
    dailyWage: Math.floor(10 * statsMultiplier),
    cookingSpeed: role === StaffRole.CHEF ? (1.0 + (statsMultiplier - 1) * 0.8) : undefined,
    moveSpeed: role === StaffRole.WAITER ? (4.0 + (statsMultiplier - 1) * 2.0) : undefined,
    isOnStrike: false
  };
};

export const VIP_PROFILES: VIPProfile[] = [
  { id: 'v1', name: '鱼干爷爷', tags: ['英雄', '传说'], color: '#E6FF00', patienceMultiplier: 0.8, tipMultiplier: 5, description: '“这道菜让我想起了年轻时的金币战！”' },
  { id: 'v2', name: '小鲑鱼', tags: ['贪吃', '极速'], color: '#FF6B00', patienceMultiplier: 2.0, tipMultiplier: 1, description: '“咕嘟咕嘟……还要更多！”' },
  { id: 'v3', name: '麻辣鱿物-萤', tags: ['偶像', '优雅'], color: '#00E5FF', patienceMultiplier: 1.5, tipMultiplier: 3, description: '“保持餐厅，保持美味。”' },
  { id: 'v4', name: '麻辣鱿物-亚', tags: ['偶像', '狂热'], color: '#FF007A', patienceMultiplier: 0.7, tipMultiplier: 2, description: '“这简直是味蕾的祭典！”' },
  { id: 'v5', name: '鱼浆帮-莎莎', tags: ['首领', '朋克'], color: '#603BFF', patienceMultiplier: 2.5, tipMultiplier: 1, description: '“在极速镇，这就是最棒的味道！”' },
  { id: 'v14', name: '鱼浆帮-曼曼', tags: ['首领', '神秘'], color: '#FFD700', patienceMultiplier: 0.8, tipMultiplier: 6, description: '“我预见到了这道菜的流行趋势。”' },
  { id: 'v15', name: '鱼浆帮-鬼福', tags: ['首领', '巨大'], color: '#4a4a4a', patienceMultiplier: 1.6, tipMultiplier: 2, description: '“嘿！这分量正合我意！”' },
];

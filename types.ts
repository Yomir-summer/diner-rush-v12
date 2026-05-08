
export enum GameState {
  START = 'START',
  SHOP = 'SHOP',
  PLAYING = 'PLAYING',
  SETTLEMENT = 'SETTLEMENT'
}

export enum FoodType {
  DRINK = 'DRINK',
  BURGER = 'BURGER',
  RAMEN = 'RAMEN',
  SUSHI = 'SUSHI',
  PIZZA = 'PIZZA',
  STEAK = 'STEAK',
  LOBSTER = 'LOBSTER',
  CAVIAR = 'CAVIAR'
}

export enum CustomerType {
  NORMAL = 'NORMAL',
  VIP = 'VIP'
}

export enum StaffRole {
  CHEF = 'CHEF',
  WAITER = 'WAITER'
}

export enum Rarity {
  N = 'N',
  R = 'R',
  SR = 'SR'
}

export interface StaffMember {
  id: string;
  name: string;
  role: StaffRole;
  rarity: Rarity;
  hiringCost: number;
  dailyWage: number;
  cookingSpeed?: number; // For Chefs: 1.0 to 2.5
  moveSpeed?: number;    // For Waiters: 3.5 to 6.0
  isOnStrike: boolean;
}

export interface VIPProfile {
  id: string;
  name: string;
  tags: string[];
  color: string;
  patienceMultiplier: number;
  tipMultiplier: number;
  description: string;
}

export interface Food {
  type: FoodType;
  color: string;
  price: number;
}

export interface Customer {
  id: string;
  type: CustomerType;
  vipProfile?: VIPProfile;
  targetSeatId: string | null;
  status: 'ENTERING' | 'WAITING_FOR_SEAT' | 'ORDERING' | 'WAITING_FOR_FOOD' | 'EATING' | 'LEAVING';
  patience: number;
  maxPatience: number;
  order: FoodType | null;
  position: [number, number, number];
  startTime: number;
  isBeingServedByStaff?: boolean; // 新增：是否正被AI服务员配送
}

export interface PlayerStats {
  coins: number;
  tablesUnlocked: number;
  decorLevel: number;
  recipesUnlocked: FoodType[];
  day: number;
  hiredStaff: StaffMember[];
}

export interface DailyReport {
  earned: number;
  served: number;
  failed: number;
  wageExpense: number; // 新增：今日薪资支出
  strikeCount: number; // 新增：今日罢工人数
}

export interface KitchenState {
  id: string;
  isCooking: boolean;
  currentDish: FoodType | null;
  progress: number;
  readyDish: FoodType | null;
}

// Added Seat interface used in GameWorld.tsx
export interface Seat {
  id: string;
  position: [number, number, number];
  isOccupied: boolean;
  customerId: string | null;
}

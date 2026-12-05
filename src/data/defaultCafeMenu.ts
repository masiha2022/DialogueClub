import { CafeMenuCategory, CafeMenuItem } from '../types/game';

export const CAFE_MENU_CATEGORIES: Array<{
  id: CafeMenuCategory;
  label: string;
}> = [
  { id: 'hot', label: 'نوشیدنی گرم' },
  { id: 'cold', label: 'نوشیدنی سرد' },
  { id: 'ice-cream', label: 'بستنی' },
  { id: 'hookah', label: 'قلیان' },
  { id: 'food', label: 'غذا' },
];

export const DEFAULT_CAFE_MENU: CafeMenuItem[] = [
  // نوشیدنی گرم
  { id: 'menu-hot-tea', name: 'چای', category: 'hot', price: 35000 },
  { id: 'menu-hot-espresso-single', name: 'اسپرسو سینگل', category: 'hot', price: 65000 },
  { id: 'menu-hot-espresso-double', name: 'اسپرسو دبل', category: 'hot', price: 85000 },
  { id: 'menu-hot-americano', name: 'آمریکانو', category: 'hot', price: 95000 },
  { id: 'menu-hot-latte', name: 'لاته', category: 'hot', price: 120000 },
  { id: 'menu-hot-cappuccino', name: 'کاپوچینو', category: 'hot', price: 115000 },
  { id: 'menu-hot-hotchocolate', name: 'هات چاکلت', category: 'hot', price: 110000 },
  { id: 'menu-hot-nescafe', name: 'نسکافه', category: 'hot', price: 90000 },
  { id: 'menu-hot-herbal', name: 'دمنوش مخصوص', category: 'hot', price: 85000 },

  // نوشیدنی سرد
  { id: 'menu-cold-water', name: 'آب', category: 'cold', price: 15000 },
  { id: 'menu-cold-iced-latte', name: 'آیس لاته', category: 'cold', price: 135000 },
  { id: 'menu-cold-iced-americano', name: 'آیس آمریکانو', category: 'cold', price: 105000 },
  { id: 'menu-cold-mojito', name: 'موهیتو', category: 'cold', price: 130000 },
  { id: 'menu-cold-lemonade', name: 'لیموناد', category: 'cold', price: 115000 },
  { id: 'menu-cold-milkshake', name: 'شیک شکلات', category: 'cold', price: 165000 },
  { id: 'menu-cold-juice', name: 'آبمیوه طبیعی', category: 'cold', price: 125000 },
  { id: 'menu-cold-soda', name: 'نوشابه / دلستر', category: 'cold', price: 45000 },

  // بستنی
  { id: 'menu-ice-classic', name: 'بستنی وانیل / شکلات', category: 'ice-cream', price: 95000 },
  { id: 'menu-ice-special', name: 'بستنی مخصوص کافه', category: 'ice-cream', price: 135000 },
  { id: 'menu-ice-affogato', name: 'آفوگاتو', category: 'ice-cream', price: 140000 },
  { id: 'menu-ice-cake', name: 'کیک بستنی', category: 'ice-cream', price: 155000 },

  // قلیان
  { id: 'menu-hookah-twoapple', name: 'قلیان دوسیب', category: 'hookah', price: 280000 },
  { id: 'menu-hookah-blueberry', name: 'قلیان بلوبری', category: 'hookah', price: 290000 },
  { id: 'menu-hookah-orange-mint', name: 'قلیان پرتقال نعنا', category: 'hookah', price: 280000 },
  { id: 'menu-hookah-lemon-mint', name: 'قلیان لیمو نعنا', category: 'hookah', price: 280000 },
  { id: 'menu-hookah-special', name: 'قلیان اسپشیال', category: 'hookah', price: 340000 },

  // غذا
  { id: 'menu-food-chicken-sandwich', name: 'ساندویچ مرغ و قارچ', category: 'food', price: 220000 },
  { id: 'menu-food-hotdog', name: 'هات داگ ویژه', category: 'food', price: 195000 },
  { id: 'menu-food-burger', name: 'برگر کلاسیک', category: 'food', price: 260000 },
  { id: 'menu-food-pizza', name: 'پیتزا پپرونی', category: 'food', price: 330000 },
  { id: 'menu-food-fries', name: 'سیب‌زمینی سرخ‌کرده', category: 'food', price: 145000 },
  { id: 'menu-food-panini', name: 'پنینی مرغ / بیکن', category: 'food', price: 215000 },
];

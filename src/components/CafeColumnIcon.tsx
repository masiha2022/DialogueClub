import React from 'react';
import {
  CakeSlice,
  Cigarette,
  Coffee,
  Cookie,
  CupSoda,
  Flame,
  GlassWater,
  IceCreamCone,
  Package,
  Pizza,
  Sandwich,
  ShoppingBag,
  Soup,
  Sparkles,
  Star,
  UtensilsCrossed,
} from 'lucide-react';
import { CafeColumnIconName } from '../types/game';

export const CAFE_COLUMN_ICON_OPTIONS: Array<{
  id: CafeColumnIconName;
  label: string;
}> = [
  { id: 'coffee', label: 'چای و قهوه' },
  { id: 'glass-water', label: 'آب' },
  { id: 'cup-soda', label: 'نوشیدنی' },
  { id: 'utensils', label: 'غذا' },
  { id: 'pizza', label: 'پیتزا' },
  { id: 'sandwich', label: 'ساندویچ' },
  { id: 'cookie', label: 'بیسکویت و کیک' },
  { id: 'cake-slice', label: 'دسر' },
  { id: 'soup', label: 'غذای گرم' },
  { id: 'ice-cream', label: 'بستنی' },
  { id: 'flame', label: 'قلیان' },
  { id: 'cigarette', label: 'اسموک' },
  { id: 'sparkles', label: 'ویژه' },
  { id: 'shopping-bag', label: 'سفارش' },
  { id: 'star', label: 'ستاره' },
  { id: 'package', label: 'سایر' },
];

interface CafeColumnIconProps {
  icon?: CafeColumnIconName;
  className?: string;
}

export const CafeColumnIcon: React.FC<CafeColumnIconProps> = ({
  icon = 'sparkles',
  className = 'w-4 h-4',
}) => {
  switch (icon) {
    case 'coffee':
      return <Coffee className={className} />;
    case 'glass-water':
      return <GlassWater className={className} />;
    case 'cup-soda':
      return <CupSoda className={className} />;
    case 'utensils':
      return <UtensilsCrossed className={className} />;
    case 'pizza':
      return <Pizza className={className} />;
    case 'sandwich':
      return <Sandwich className={className} />;
    case 'cookie':
      return <Cookie className={className} />;
    case 'cake-slice':
      return <CakeSlice className={className} />;
    case 'soup':
      return <Soup className={className} />;
    case 'ice-cream':
      return <IceCreamCone className={className} />;
    case 'flame':
      return <Flame className={className} />;
    case 'cigarette':
      return <Cigarette className={className} />;
    case 'shopping-bag':
      return <ShoppingBag className={className} />;
    case 'star':
      return <Star className={className} />;
    case 'package':
      return <Package className={className} />;
    case 'sparkles':
    default:
      return <Sparkles className={className} />;
  }
};

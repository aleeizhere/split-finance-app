import { createElement } from "react";
import {
  BanknoteIcon,
  BusIcon,
  CarIcon,
  CoffeeIcon,
  FilmIcon,
  FuelIcon,
  GiftIcon,
  GitMergeIcon,
  GraduationCapIcon,
  HeartPulseIcon,
  HouseIcon,
  PlaneIcon,
  ReceiptIcon,
  ShirtIcon,
  ShoppingBagIcon,
  ShoppingBasketIcon,
  SmartphoneIcon,
  TagIcon,
  UtensilsIcon,
  WifiIcon,
  type LucideIcon,
} from "lucide-react";

// Categories are free-form keys the AI invents (e.g. FOOD_BILLS), so match on words.
const rules: [RegExp, LucideIcon][] = [
  [/ACCOUNT_MERGE/, GitMergeIcon],
  [/GROCER|SUPERMARKET/, ShoppingBasketIcon],
  [/COFFEE|CAFE/, CoffeeIcon],
  [/FOOD|DINING|RESTAURANT|LUNCH|DINNER|BREAKFAST|MEAL/, UtensilsIcon],
  [/FUEL|PETROL|GAS_STATION/, FuelIcon],
  [/TAXI|UBER|CAREEM|RIDE|CAR|PARKING/, CarIcon],
  [/BUS|TRAIN|METRO|TRANSPORT|COMMUTE/, BusIcon],
  [/TRAVEL|FLIGHT|HOTEL|TRIP/, PlaneIcon],
  [/RENT|HOUSE|HOME|MORTGAGE/, HouseIcon],
  [/INTERNET|WIFI/, WifiIcon],
  [/PHONE|MOBILE/, SmartphoneIcon],
  [/BILL|UTILIT|ELECTRIC|WATER/, ReceiptIcon],
  [/HEALTH|MEDIC|DOCTOR|PHARMA|GYM/, HeartPulseIcon],
  [/MOVIE|CINEMA|ENTERTAIN|GAME|SUBSCRIPTION/, FilmIcon],
  [/CLOTH|APPAREL|FASHION/, ShirtIcon],
  [/SHOP/, ShoppingBagIcon],
  [/EDUCATION|SCHOOL|COURSE|BOOK/, GraduationCapIcon],
  [/GIFT|DONATION|CHARITY/, GiftIcon],
  [/SALARY|INCOME|PAY|REFUND|TRANSFER/, BanknoteIcon],
];

export function categoryIcon(key: string | null): LucideIcon {
  if (!key) return TagIcon;
  return rules.find(([pattern]) => pattern.test(key))?.[1] ?? TagIcon;
}

/** Icon for a category key (the icons are static modules, picked by lookup). */
export function CategoryIcon({ categoryKey, className }: { categoryKey: string | null; className?: string }) {
  return createElement(categoryIcon(categoryKey), { className });
}

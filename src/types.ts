export type UserRole = 'Farmer' | 'Buyer' | 'Admin';

export interface UserSession {
  id: number;
  name: string;
  phone: string;
  role: UserRole;
  hasPin: boolean;
}

export type CropCategory = 'Vegetables' | 'Fruits' | 'Grains';

export interface Crop {
  id: number;
  farmer_id: number;
  farmer_name: string;
  name: string;
  category: CropCategory;
  stock_kg: number;
  price_per_kg: number;
  harvest_date: string;
  image_url: string | null;
}

export interface OrderRecord {
  id: number;
  order_code: string;
  buyer_id: number;
  buyer_name: string;
  buyer_phone: string;
  delivery_address: string;
  crop_id: number | null;
  crop_name: string;
  farmer_id: number;
  quantity: number;
  total_price: number;
  status: string;
  payment_method: string;
  order_date: string;
}

export interface NotificationItem {
  id: number;
  user_id: number;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface ChatMessage {
  id: number;
  from: string;
  from_role: 'Buyer' | 'Farmer';
  to: 'Buyer' | 'Farmer';
  msg: string;
  time: string;
}

export interface CartItem {
  product: Crop;
  qty: number;
}

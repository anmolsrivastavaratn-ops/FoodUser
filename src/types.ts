export interface User {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  role: 'user' | 'admin';
}

export interface Deal {
  id: string;
  restaurant_id?: string;
  title: string;
  restaurant_name: string;
  image_url: string;
  original_price: number;
  discount_price: number;
  start_time: string;
  end_time: string;
  stock: number;
  is_veg?: boolean;
  location?: string;
  restaurant_address?: string;
  restaurant_phone?: string;
  restaurant_hours?: string;
}

export interface Order {
  id: string;
  user_id: string;
  total_price: number;
  status: 'preparing' | 'picked' | 'on the way' | 'delivered' | 'rejected';
  created_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  deal_id: string;
  quantity: number;
  price: number;
}

export interface MenuItem extends Deal {
  // Alias for Deal to fix type errors
}

export interface CartItem extends Deal {
  quantity: number;
}

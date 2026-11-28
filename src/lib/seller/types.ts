export type VerifiedPurchaseItem = {
  id: string;
  product_name: string;

  // Optional for backward compatibility with older records.
  quantity?: number;
  unit_price?: number;
  line_total?: number;
};

export type SellerRegistration = {
  id: string;

  // Customer details
  name: string;
  phone: string;
  customer_type: string;
  purchase_amount: number | null;
  whatsapp_consent: boolean;
  source?: string;

  // Registration timestamps
  created_at: string | null;
  updated_at?: string | null;

  // Main statuses
  seller_status: string;
  amount_status: string;
  bill_status: string;
  coupon_status: string;

  // Seller notification
  seller_notification_status: "unread" | "read";

  // Seller purchase verification
  verified_items?: VerifiedPurchaseItem[];
  verified_purchase_amount?: number | null;
  confirmed_coupon_value?: number | null;

  // Rejection details
  rejection_reason?: string | null;
  seller_note?: string | null;

  // Verification / rejection timestamps
  verified_at?: string | null;
  rejected_at?: string | null;

  // Bill
  bill_number?: string | null;
  bill_generated_at?: string | null;
  bill_file_name?: string | null;
  bill_sent_at?: string | null;
  bill_public_token?: string | null;
};

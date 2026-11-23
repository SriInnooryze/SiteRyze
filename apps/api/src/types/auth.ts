export interface AuthContext {
  userId: string;
  businessId: string;
  role: "OWNER" | "EDITOR";
}

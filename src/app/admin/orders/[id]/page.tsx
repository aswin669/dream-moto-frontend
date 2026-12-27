import { redirect } from "next/navigation";

/** Links in notifications name an order: open it in the orders list. */
export default async function AdminOrderLink({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/admin/orders?order=${encodeURIComponent(id)}`);
}

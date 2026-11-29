import mongoose from "mongoose";
import { HttpError, userRoute } from "@/lib/api-helpers";
import { connectDB } from "@/lib/db";
import { OrderModel } from "@/models/Order";
import { ensureInvoice, invoicePdf } from "@/lib/invoice-store";
import { invoiceFileName } from "@/lib/invoice-core";
import { pdfResponse } from "@/lib/pdf-response";

/** The customer's own invoice as a real PDF (full prices). Only the owner of the order can download it. */
export const GET = userRoute(async (_req, { params }, user) => {
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) throw new HttpError("Order not found.", 404);
  await connectDB();
  const mine = await OrderModel.exists({ _id: id, user: user.id });
  if (!mine) throw new HttpError("Order not found.", 404);
  const inv = await ensureInvoice(id);
  if (!inv) throw new HttpError("Your invoice is ready once the order is confirmed.", 400);
  const bytes = await invoicePdf(inv, { hidePrices: false });
  return pdfResponse(bytes, invoiceFileName(inv.number), true);
});
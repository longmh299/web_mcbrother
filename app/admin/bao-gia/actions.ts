'use server';

import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/auth';

/** "Bỏ qua" hoặc đưa lại vào hàng chờ */
export async function setQuoteSkip(formData: FormData) {
  await requireAdmin();
  const quoteId = String(formData.get('quoteId') || '');
  const updatedAt = new Date(String(formData.get('updatedAt') || ''));
  if (!quoteId || Number.isNaN(updatedAt.getTime())) return;
  if (formData.get('skip') === '1') {
    const data = { status: 'skip', productId: null, quoteUpdatedAt: updatedAt };
    await prisma.quoteWriteUp.upsert({ where: { quoteId }, update: data, create: { quoteId, ...data } });
  } else {
    await prisma.quoteWriteUp.deleteMany({ where: { quoteId } });
  }
  revalidatePath('/admin/bao-gia');
}

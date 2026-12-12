'use server';

import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/auth';

export async function markChatHandled(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get('id') || '');
  if (!id) return;
  // giữ nguyên updatedAt để thứ tự danh sách không nhảy
  const row = await prisma.chatSession.findUnique({ where: { id }, select: { updatedAt: true } });
  if (row) await prisma.chatSession.update({ where: { id }, data: { unanswered: [], updatedAt: row.updatedAt } });
  revalidatePath('/admin/chat');
}

export async function deleteChat(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get('id') || '');
  if (id) await prisma.chatSession.deleteMany({ where: { id } });
  revalidatePath('/admin/chat');
}

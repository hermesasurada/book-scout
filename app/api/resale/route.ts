import { getDb } from "../../../db";
import { refreshResale } from "../../../lib/resale";

// Refresh the Aladin 매입가 of every 내 서재 book, or just { bookId }.
export async function POST(request: Request) {
  const { bookId } = (await request.json().catch(() => ({}))) as { bookId?: number };
  const result = await refreshResale(await getDb(), bookId);
  // Every lookup failing means Aladin is down or its page changed.
  if (result.failed && !result.checked) return Response.json({ error: "알라딘 매입가를 확인하지 못했습니다.", ...result }, { status: 502 });
  return Response.json(result);
}

import assert from "node:assert/strict";
import test from "node:test";
import { parsePurchaseMail } from "../lib/aladinMail";
import { authorNames, coreTitle } from "../lib/catalog";
import { parseCsv } from "../lib/csv";
import { resaleLabel } from "../lib/books";
import { parseResale } from "../lib/providers";
import { readingPatch } from "../lib/readingInput";

test("CSV: quoted commas, doubled quotes and newlines", () => {
  const rows = parseCsv('"a","b, c","say ""hi""","line1\nline2"\n"x","","",""\n');
  assert.deepEqual(rows[0], ["a", "b, c", 'say "hi"', "line1\nline2"]);
  assert.equal(rows.length, 2);
});

test("title core and author names for edition matching", () => {
  assert.equal(coreTitle("돈의 심리학 - 당신은 왜 부자가 되지 못했는가"), "돈의심리학");
  assert.equal(coreTitle("[세트] 제로 투 원 + 경영의 모험 - 전2권"), "제로투원+경영의모험");
  assert.equal(coreTitle("로스트 심벌 2/완결"), "로스트심벌2");
  assert.deepEqual(authorNames("피터 린치, 존 로스차일드 (지은이), 고영태 (옮긴이)"), ["피터린치", "존로스차일드", "고영태"]);
  assert.deepEqual(authorNames("마크 오언|케빈 모러"), ["마크오언", "케빈모러"]);
});

const row = (itemId: string, title: string, qty: number, unit: string, price: string) => `
  <tr>
    <td><a href="https://www.aladin.co.kr/shop/wproduct.aspx?ItemId=${itemId}" target="_blank">${title}</a>
      <div style='font-size:11px'>지은이 / 출판사</div></td>
    <td><strong style="font-size:11px">${qty}</strong>${unit}</td>
    <td><strong style="font-size:11px; color:#3161ce">${price}</strong>원</td>
  </tr>`;

test("store purchase mail", () => {
  const html = `<table><tr><td>알라딘을 이용해 주셔서 정말 감사합니다.<br/><strong>홍길동</strong>님께서 2026-09-11, 분당서현점에서 구매하신 내용입니다.</td></tr>
    <tr><td>상품명</td><td>수량</td><td>가격</td></tr>
    ${row("401921463", "[중고] 더 위험한 과학책", 1, "권", "13,600")}
    ${row("187041413", "봉투 - 200원", 2, "개", "200")}</table>`;
  const mail = parsePurchaseMail("감사합니다. 홍길동님의 중고매장 구매내용을 알려드립니다.", html, "2026-09-12");
  assert.ok(mail);
  assert.equal(mail.kind, "store");
  assert.equal(mail.purchasedAt, "2026-09-11");
  assert.equal(mail.store, "분당서현점");
  assert.deepEqual(mail.lines[0], { itemId: "401921463", title: "더 위험한 과학책", quantity: 1, price: 13600, condition: "used" });
  assert.equal(mail.lines[1].quantity, 2);
});

test("online order mail", () => {
  const html = `<table><tr><td>주문일</td><td>2026년 7월 5일 일요일 00시33분</td></tr>
    <tr><td>주문번호</td><td>001-A640359298</td></tr>
    ${row("394450559", "돈 때문에 불안하다는 착각 - 경제적 불안을 권하는 사회에서", 1, "권", "18,000")}</table>`;
  const mail = parsePurchaseMail("감사합니다. 홍길동님의 주문을 접수하였습니다.", html, "2026-07-04");
  assert.ok(mail);
  assert.equal(mail.kind, "online");
  assert.equal(mail.purchasedAt, "2026-07-05");
  assert.equal(mail.orderNo, "001-A640359298");
  assert.equal(mail.lines[0].condition, "new");
  assert.equal(mail.lines[0].price, 18000);
  assert.equal(parsePurchaseMail("상품을 발송하였습니다.", html, "2026-07-04"), null);
});

test("purchase-history CSV: books only, store vs online, used copies", async () => {
  const { parseOrderCsv } = await import("../lib/orderCsv");
  const csv = [
    "﻿주문일,주문번호,도서명,저자/출판사,수량,단가,배송비,할인/적립금,결제금액,상태",
    "2026-01-05,001-A943118668,[출판사 사은품] <돈의 방정식> 북마크 [사은품],,1,200,0,마일리지 200,25200,주문완료",
    "2026-01-05,001-A943118668,돈의 방정식,모건 하우절 / 서삼독,1,25200,,,,",
    '2025-11-18,중고매장(분당서현점),[중고] 반도체 초격차,"마르크 헤잉크 지음, 김장렬 옮김 / 이든하우스",1,16400,0,0,16400,구매완료',
    "2026-04-26,001-A294179258,Project Hail Mary (원서),앤디 위어 / Ballantine Group,1,10800,,,,",
    "2023-12-15,중고매장(분당서현점),(할인상품) The Blur,민 레 / Alfred A. Knopf,1,8000,0,0,37400,구매완료",
    "2023-12-15,중고매장(분당서현점),[중고] I Wonder Why : Stars Twinkle,Kingfisher,1,3000,,,,",
  ].join("\n");
  const { lines, skipped } = parseOrderCsv(csv);
  assert.equal(skipped.length, 1);
  assert.deepEqual(lines[0], {
    purchasedAt: "2026-01-05", orderNo: "001-A943118668", channel: "aladin_online", store: "",
    title: "돈의 방정식", author: "모건 하우절", publisher: "서삼독", quantity: 1, price: 25200, condition: "new",
  });
  assert.equal(lines[1].channel, "aladin_store");
  assert.equal(lines[1].store, "분당서현점");
  assert.equal(lines[1].condition, "used");
  assert.equal(lines[1].title, "반도체 초격차");
  assert.equal(lines[2].title, "Project Hail Mary");
  assert.equal(lines[3].title, "The Blur");
  assert.equal(lines[3].condition, "new");
  assert.equal(lines[4].author, "Kingfisher");
  assert.equal(lines[4].publisher, "Kingfisher");
});

test("reading edit: 날짜 모름 clears the dates, 완독 연도만 허용", () => {
  assert.deepEqual(readingPatch({ status: "finished", datesUnknown: true, finishedAt: "2026-10-20" }), {
    status: "finished",
    datesUnknown: true,
    startedAt: null,
    finishedAt: null,
    stoppedAt: null,
  });
  assert.deepEqual(readingPatch({ datesUnknown: false, startedAt: "2026-10-01" }), { datesUnknown: false, startedAt: "2026-10-01" });
  assert.deepEqual(readingPatch({ finishedAt: "2019" }), { finishedAt: "2019" });
  assert.equal(typeof readingPatch({ startedAt: "2019" }), "string");
});

test("매입가: the edition with our ItemId, 매입불가 at 0원, and unreadable pages throw", () => {
  const edition = (itemId: string, prices: string[]) =>
    `<tr><td valign="top" width="25"></td><td><a href="https://www.aladin.co.kr/shop/wproduct.aspx?ItemId=${itemId}"><img/></a></td>${["19,800", ...prices]
      .map((price) => `<td width="25%" class="c2b_tablet3">${price}원</td>`)
      .join("")}</tr>`;
  const page = `<table id="searchResult">${edition("1", ["2,100", "1,900", "1,600"])}${edition("22", ["1,700", "1,700", "1,700"])}${edition("3", ["0", "0", "0"])}</table>`;
  assert.deepEqual(parseResale(page, "1"), { status: "buying", priceBest: 2100, priceGood: 1900, priceFair: 1600 });
  assert.equal(parseResale(page, "22").priceBest, 1700);
  assert.deepEqual(parseResale(page, "3"), { status: "refused", priceBest: null, priceGood: null, priceFair: null });
  assert.equal(parseResale(page, "2").status, "unlisted");
  assert.equal(parseResale("'978' 에 대한 검색결과가 없습니다.", "1").status, "unlisted");
  assert.throws(() => parseResale("<html>점검 중</html>", "1"));
  assert.throws(() => parseResale('<table id="searchResult"><td valign="top" width="25">ItemId=1</td></table>', "1"));

  assert.equal(resaleLabel({ resaleStatus: "buying", priceBest: 9300, priceFair: 7400 }), "매입가 7,400~9,300원");
  assert.equal(resaleLabel({ resaleStatus: "buying", priceBest: 2400, priceFair: 2400 }), "매입가 2,400원");
  assert.equal(resaleLabel({ resaleStatus: "refused", priceBest: null, priceFair: null }), "매입 불가");
  assert.equal(resaleLabel({ resaleStatus: null, priceBest: null, priceFair: null }), "");
});

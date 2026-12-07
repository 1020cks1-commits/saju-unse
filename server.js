import PDFDocument from "pdfkit";
import "dotenv/config";
import crypto from "crypto";
import express from "express";
import cookieParser from "cookie-parser";
import jwt from "jsonwebtoken";
import { createClient } from "@supabase/supabase-js";  
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type } from "@google/genai";
import { calculateFourPillars } from "manseryeok";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());
app.use("/images", express.static(path.join(__dirname, "images")));

const PORT = process.env.PORT || 3000;
const MODEL_CANDIDATES = ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-4-hydrogen"];
const JWT_SECRET = process.env.JWT_SECRET || "byeolbit_fallback_secret_2026";
const REQUIRE_CREDITS = process.env.REQUIRE_CREDITS !== "false";

const sajuJobs = new Map();
setInterval(() => {
  const now = Date.now();
  for (const [id, job] of sajuJobs.entries()) {
    if (now - job.createdAt > 15 * 60 * 1000) sajuJobs.delete(id);
  }
}, 5 * 60 * 1000);

const supabase =
  process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_KEY
    ? createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY)
    : null;

app.get("/", (req, res) => res.sendFile(path.join(__dirname, "index.html")));
app.get("/images/loading.mp4", (req, res) => res.sendFile(path.join(__dirname, "loading.mp4")));
app.get("/images/intro.mp4", (req, res) => res.sendFile(path.join(__dirname, "intro.mp4")));
app.get("/robots.txt", (req, res) => {
  res.type("text/plain").send("User-agent: *\nAllow: /\nSitemap: https://www.sajuunse.kr/sitemap.xml\n");
});

app.get("/sitemap.xml", (req, res) => {
  res.type("application/xml").send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://www.sajuunse.kr/</loc><changefreq>daily</changefreq><priority>1.0</priority></url>
  <url><loc>https://www.sajuunse.kr/terms</loc><changefreq>monthly</changefreq><priority>0.5</priority></url>
</urlset>`);
});
app.get("/terms", (req, res) => {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.send(`<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>서비스 이용약관 | 별빛운세정원</title><style>body{font-family:-apple-system,BlinkMacSystemFont,"Malgun Gothic",sans-serif;max-width:780px;margin:30px auto;padding:20px;line-height:1.8;color:#1e293b;background:#f8fafc;}h1{font-size:22px;border-bottom:2px solid #0f172a;padding-bottom:10px;}h3{margin-top:22px;font-size:15px;color:#0f172a;}p{margin:6px 0;font-size:14px;white-space:pre-line;}footer{margin-top:36px;padding-top:16px;border-top:1px solid #cbd5e1;font-size:12.5px;color:#475569;}</style></head><body>
<h1>📜 별빛운세정원 서비스 이용약관</h1>
<h3>제1조 (목적)</h3><p>본 약관은 꽃길과비단길(이하 "회사")이 운영하는 온라인 사주·운세 플랫폼 '별빛운세정원'(이하 "서비스")의 이용과 관련하여 회사와 이용자 간의 권리, 의무 및 책임사항을 규정함을 목적으로 합니다.</p>
<h3>제2조 (용어의 정의)</h3><p>1. "회원"이란 카카오 간편 로그인 등을 통해 서비스에 접속하여 본 약관에 동의하고 이용 계약을 체결한 자를 말합니다.\n2. "이용권"이란 서비스 내 유료 콘텐츠(정통 종합사주, 10년 대운, 2인 정밀 궁합, 2027 신년운세, 보관함 개방, PDF 소장 등)를 열람하기 위해 구매하는 전자적 증표를 말합니다.</p>
<h3>제3조 (약관의 게시 및 개정)</h3><p>회사는 본 약관의 내용을 서비스 초기 화면 하단에 게시하며, 관련 법령을 위배하지 않는 범위에서 개정할 수 있습니다.</p>
<h3>제4조 (회원가입 및 계정 관리)</h3><p>회원가입은 이용자가 카카오 계정 인증을 완료하고 서비스에 접속함으로써 성립되며, 타인의 정보를 도용하여 가입한 경우 서비스 이용이 제한될 수 있습니다.</p>
<h3>제5조 (서비스의 내용 및 제공)</h3><p>회사는 한국천문연구원(KASI) 기반 만세력 계산과 인공지능(AI) 분석 기술을 결합하여 사주·운세 콘텐츠 및 추가 질의응답 서비스를 제공합니다.</p>
<h3>제6조 (유료 서비스 및 이용권 유효기간)</h3><p>1. 유료 콘텐츠는 회사가 정한 가격(단건 990원, 묶음 할인 패키지)에 따라 이용권을 구매한 후 사용할 수 있습니다.\n2. 유상으로 구매한 이용권의 유효기간은 결제일로부터 1년(12개월)으로 하며, 기간 경과 시 미사용 이용권은 소멸될 수 있습니다.</p>
<h3>제7조 (이용자의 의무)</h3><p>이용자는 서비스를 통해 얻은 결과물을 회사의 사전 승낙 없이 상업적으로 재판매하거나, 비정상적인 자동화 프로그램(매크로)으로 서버에 과부하를 주는 행위를 하여서는 안 됩니다.</p>
<h3>제8조 (서비스의 면책)</h3><p>본 서비스가 제공하는 사주·궁합 풀이는 전통 명리학 기반의 자기성찰 및 엔터테인먼트 참고 자료이며, 의학적·법률적·재무적·투자 판단의 절대적 근거로 사용할 수 없습니다. 이용자의 최종 의사결정에 따른 책임은 이용자 본인에게 있습니다.</p>
<h3>제9조 (지식재산권)</h3><p>서비스 내 디자인, 캐릭터 이미지, 영상, UI 및 시스템에 대한 저작권과 지식재산권은 회사에 귀속됩니다.</p>
<h3>제10조 (분쟁 해결 및 관할 법원)</h3><p>서비스 이용과 관련하여 회사와 이용자 간 분쟁이 발생한 경우 상호 원만한 협의를 원칙으로 하며, 소송이 제기될 경우 민사소송법상 관할 법원을 전속 관할로 합니다.</p>
<h3>제11조 (콘텐츠 제공 및 배송 규정: 제공 방법·기간·배송비)</h3><p>1. 제공 방법: 본 서비스의 모든 상품은 무형의 디지털 콘텐츠(온라인 웹 리포트 및 PDF 다운로드 파일)로 제공되며, 실물 택배 배송 상품이 아닙니다.\n2. 제공 기간: 결제 완료 즉시 이용권이 지급되며, 사주·운세 리포트 조회 시 즉시(약 10~40초 이내 생성 완료) 온라인 화면 및 다운로드로 제공됩니다.\n3. 배송비: 실물 배송이 없는 디지털 콘텐츠 서비스로, 별도의 배송비는 발생하지 않습니다(배송비 0원).</p>
<h3>제12조 (청약철회, 취소 및 환불 규정)</h3><p>1. 전액 환불: 이용권 구매 후 단 1회도 사용하지 않은 상태에서 결제일로부터 7일 이내에 환불을 요청하는 경우, 수수료 공제 없이 전액 환불(결제 취소) 처리됩니다.\n2. 청약철회 제한: 전자상거래법 제17조 제2항 제5호에 따라 이용권을 사용하여 사주·궁합 리포트의 생성 및 열람이 개시된 경우 디지털 콘텐츠 특성상 청약철회(환불)가 제한됩니다.\n3. 묶음 상품 일부 사용 후 환불: 5·10이용권 등 할인 패키지 구매 후 일부 횟수를 사용한 경우, 사용한 횟수를 단건 정가(1회 990원)로 계산하여 공제한 나머지 잔액을 환불해 드립니다.\n4. 오류 보상: 시스템 장애로 리포트가 정상 제공되지 않았음에도 이용권이 차감된 경우 100% 복구 또는 전액 환불해 드립니다.\n5. 환불 접수 및 기간: 고객센터(010-4964-1660 / 1020cks@naver.com)로 요청 시 영업일 기준 3일 이내 취소 진행하며, 카드사·간편결제사 반영까지 3~7영업일이 소요될 수 있습니다.</p>
<footer>상호명: 꽃길과비단길 | 대표자: 최우현 | 사업자등록번호: 216-05-72098<br/>사업장 소재지: 서울특별시 중랑구 망우로74길 58, 2동 지층205호(망우동, 현대빌라)<br/>고객센터: 010-4964-1660 (1020cks@naver.com) | <a href="/">← 별빛운세정원 홈으로 돌아가기</a></footer>
</body></html>`);
});
app.get("/privacy", (req, res) => {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.send(`<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>개인정보처리방침 | 별빛운세정원</title><style>body{font-family:-apple-system,BlinkMacSystemFont,"Malgun Gothic",sans-serif;max-width:780px;margin:30px auto;padding:20px;line-height:1.8;color:#1e293b;background:#f8fafc;}h1{font-size:22px;border-bottom:2px solid #0f172a;padding-bottom:10px;}h3{margin-top:22px;font-size:15px;color:#0f172a;}p{margin:6px 0;font-size:14px;white-space:pre-line;}footer{margin-top:36px;padding-top:16px;border-top:1px solid #cbd5e1;font-size:12.5px;color:#475569;}</style></head><body>
<h1>🔒 별빛운세정원 개인정보처리방침</h1>
<h3>제1조 (개인정보의 처리 목적)</h3><p>꽃길과비단길('별빛운세정원')은 회원 식별, 사주·궁합 맞춤 결과 생성, 내 사주 보관함 저장, 유료 이용권 정산 및 고객 문의 대응을 목적으로 개인정보를 처리합니다.</p>
<h3>제2조 (수집하는 개인정보 항목)</h3><p>1. 필수 항목: 카카오 계정 고유 식별자(ID), 닉네임\n2. 서비스 이용 입력 항목: 이름(또는 별칭), 성별, 생년월일시, 양력/음력/윤달 여부, 질문 내용\n3. 결제 및 접속 기록: 유료 결제 내역, 서비스 이용 기록, 접속 로그</p>
<h3>제3조 (개인정보의 보유 및 이용기간)</h3><p>1. 회원 탈퇴 요청 시 지체 없이 파기합니다.\n2. 단, 관계 법령(전자상거래 등에서의 소비자보호에 관한 법률)에 따라 계약 또는 청약철회 등에 관한 기록은 5년, 대금결제 및 재화 등의 공급에 관한 기록은 5년, 소비자의 불만 또는 분쟁처리에 관한 기록은 3년간 보관합니다.</p>
<h3>제4조 (개인정보의 제3자 제공)</h3><p>회사는 이용자의 동의 없이 개인정보를 외부에 판매하거나 제3자에게 제공하지 않습니다. (단, 법령에 의한 수사기관의 적법한 요청이 있는 경우는 예외로 합니다.)</p>
<h3>제5조 (개인정보 처리 위탁)</h3><p>회사는 원활한 서비스 제공을 위해 클라우드 서버(Cloudtype), 데이터베이스(Supabase), AI 연산(Google Gemini API) 및 전자결제 대행사(PG)에 인프라 처리를 위탁할 수 있습니다.</p>
<h3>제6조 (정보주체의 권리 및 행사 방법)</h3><p>이용자는 언제든지 [보관함] 내 삭제 버튼을 통해 본인의 사주 기록을 직접 삭제할 수 있으며, 회원 탈퇴 및 전체 삭제를 고객센터(010-4964-1660 / 1020cks@naver.com)로 요청할 수 있습니다.</p>
<h3>제7조 (쿠키의 설치·운영 및 거부)</h3><p>회사는 로그인 상태 유지를 위해 보안 쿠키(HttpOnly Cookie)를 사용하며, 이용자는 브라우저 설정을 통해 쿠키 저장을 거부할 수 있습니다.</p>
<h3>제8조 (개인정보의 안전성 확보조치)</h3><p>회사는 모든 통신 구간을 HTTPS(SSL)로 암호화하며, 인증 토큰 암호화 및 관리자 접근 통제를 적용하여 개인정보를 안전하게 보호합니다.</p>
<h3>제9조 (개인정보 보호책임자 및 문의처)</h3><p>• 상호명: 꽃길과비단길 / 책임자: 최우현\n• 이메일: 1020cks@naver.com / 연락처: 010-4964-1660</p>
<footer>상호명: 꽃길과비단길 | 대표자: 최우현 | 사업자등록번호: 216-05-72098<br/>사업장 소재지: 서울특별시 중랑구 망우로74길 58, 2동 지층205호(망우동, 현대빌라)<br/>고객센터: 010-4964-1660 (1020cks@naver.com) | <a href="/">← 별빛운세정원 홈으로 돌아가기</a></footer>
</body></html>`);
});
async function getAuthUser(req) {
  try {
    const token = req.cookies?.byeolbit_token;
    if (!token || !supabase) return null;
    const decoded = jwt.verify(token, JWT_SECRET);
   const { data, error } = await supabase.from("users").select("id, kakao_id, nickname, credits, vault_unlocked, followup_credits").eq("id", decoded.userId).single();
    return error || !data ? null : data;
  } catch { return null; }
}

function getBaseUrl(req) {
  const rawProto = req.headers["x-forwarded-proto"] || req.protocol || "https";
  return `${String(rawProto).split(",")[0].trim()}://${req.get("host")}`;
}

function setAuthCookie(req, res, user) {
  const token = jwt.sign({ userId: user.id, nickname: user.nickname }, JWT_SECRET, { expiresIn: "30d" });
  const isHttps = req.secure || String(req.headers["x-forwarded-proto"] || "").includes("https");
  res.cookie("byeolbit_token", token, { httpOnly: true, sameSite: "lax", secure: isHttps, maxAge: 1000 * 60 * 60 * 24 * 30 });
}

function sendLoginErrorPage(res, title, detail) {
  res.status(500).send(`<html lang="ko"><body style="background:#0b0c14;color:#fff;font-family:sans-serif;padding:40px;"><h2>⚠️ 카카오 로그인 오류</h2><p style="color:#fde68a;">${title}</p><pre style="background:#181a28;padding:16px;border-radius:12px;color:#fda4af;">${detail}</pre><br/><a href="/" style="color:#93c5fd;">← 돌아가기</a></body></html>`);
}

app.get("/auth/kakao", (req, res) => {
  const clientId = process.env.KAKAO_CLIENT_ID;
  if (!clientId) return sendLoginErrorPage(res, "KAKAO_CLIENT_ID 미설정", "환경변수를 확인하세요.");
  const redirectUri = `${getBaseUrl(req)}/auth/kakao/callback`;
  res.redirect(`https://kauth.kakao.com/oauth/authorize?client_id=${encodeURIComponent(clientId)}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code`);
});

app.get("/auth/kakao/callback", async (req, res) => {
  try {
    const { code, error, error_description } = req.query;
    if (error || !code) return sendLoginErrorPage(res, "카카오 인증 취소", `${error}: ${error_description || ""}`);
    if (!supabase) return sendLoginErrorPage(res, "Supabase 미연결", "환경변수 확인 필요");

    const bodyParams = new URLSearchParams({
      grant_type: "authorization_code",
      client_id: process.env.KAKAO_CLIENT_ID,
      redirect_uri: `${getBaseUrl(req)}/auth/kakao/callback`,
      code: String(code),
    });
    if (process.env.KAKAO_CLIENT_SECRET) bodyParams.append("client_secret", process.env.KAKAO_CLIENT_SECRET);

    const tokenData = await (await fetch("https://kauth.kakao.com/oauth/token", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded;charset=utf-8" }, body: bodyParams,
    })).json();
    if (!tokenData.access_token) return sendLoginErrorPage(res, "카카오 토큰 실패", JSON.stringify(tokenData));

    const kakaoUser = await (await fetch("https://kapi.kakao.com/v2/user/me", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    })).json();
    const kakaoId = String(kakaoUser.id);
    const nickname = kakaoUser.kakao_account?.profile?.nickname || kakaoUser.properties?.nickname || "별빛회원";

    let { data: existingUser, error: selectErr } = await supabase.from("users").select("id, kakao_id, nickname, credits").eq("kakao_id", kakaoId).maybeSingle();
    if (selectErr) return sendLoginErrorPage(res, "DB 조회 실패", JSON.stringify(selectErr));

    if (!existingUser) {
      const { data: created, error: insertErr } = await supabase.from("users").insert({ kakao_id: kakaoId, nickname, credits: 0 }).select("id, kakao_id, nickname, credits").single();
      if (insertErr) return sendLoginErrorPage(res, "DB 저장 실패", JSON.stringify(insertErr));
      existingUser = created;
    } else if (existingUser.nickname !== nickname) {
      await supabase.from("users").update({ nickname }).eq("id", existingUser.id);
      existingUser.nickname = nickname;
    }

    setAuthCookie(req, res, existingUser);
    res.redirect("/");
  } catch (err) {
    return sendLoginErrorPage(res, "서버 오류", err?.message || String(err));
  }
});

app.get("/api/me", async (req, res) => res.json({ user: await getAuthUser(req) }));
app.post("/auth/logout", (req, res) => { res.clearCookie("byeolbit_token"); res.json({ ok: true }); });
app.post("/auth/test-login", async (req, res) => {
  try {
    const { id, pw } = req.body || {};
    const validId = process.env.REVIEW_ID || "pgtest01";
    const validPw = process.env.REVIEW_PW || "StarGarden990!";
    if (String(id || "").trim() !== validId || String(pw || "") !== validPw) {
      return res.status(401).json({ error: "테스트 아이디 또는 비밀번호가 일치하지 않습니다." });
    }
    if (!supabase) return res.status(500).json({ error: "DB 미연결" });
    const kakaoId = "9999990001";
    let { data: u } = await supabase.from("users").select("id, kakao_id, nickname, credits").eq("kakao_id", kakaoId).maybeSingle();
    if (!u) {
      const { data: created, error } = await supabase.from("users").insert({ kakao_id: kakaoId, nickname: "PG심사테스터", credits: 0 }).select("id, kakao_id, nickname, credits").single();
      if (error) return res.status(500).json({ error: "테스트 계정 생성 실패" });
      u = created;
    }
    setAuthCookie(req, res, u);
    res.json({ ok: true, user: u });
  } catch { res.status(500).json({ error: "로그인 오류" }); }
});
let fallbackVisits = Number(process.env.START_VISITS || 78000);
app.post("/api/visit", async (req, res) => {
  try {
    if (supabase) {
      const { data } = await supabase.from("site_stats").select("count").eq("id", "visits").maybeSingle();
      const nextCount = (data?.count ? Number(data.count) : fallbackVisits) + 1;
      await supabase.from("site_stats").upsert({ id: "visits", count: nextCount });
      return res.json({ count: nextCount });
    }
  } catch {}
  fallbackVisits += 1;
  res.json({ count: fallbackVisits });
});

app.get("/api/history", async (req, res) => {
  const user = await getAuthUser(req);
  if (!user) return res.status(401).json({ error: "로그인이 필요합니다." });
  if (!user.vault_unlocked) return res.status(403).json({ locked: true, error: "보관함은 이용권 2매로 영구 개방 후 이용하실 수 있습니다." });
  const { data, error } = await supabase.from("saju_history").select("id, mode, subject_name, birth_summary, result_json, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(20);
  if (error) return res.status(500).json({ error: "보관함 조회 실패" });
  res.json({ items: data || [] });
});

app.post("/api/history/unlock", async (req, res) => {
  const user = await getAuthUser(req);
  if (!user) return res.status(401).json({ error: "로그인이 필요합니다." });
  if (!supabase) return res.status(500).json({ error: "DB 미연결" });
  if (user.vault_unlocked) return res.json({ ok: true, vault_unlocked: true, credits: user.credits });
  if (Number(user.credits || 0) < 2) return res.status(402).json({ error: "보관함 영구 개방에는 이용권 2매가 필요합니다." });
  const nextCredits = Number(user.credits) - 2;
  const { error } = await supabase.from("users").update({ credits: nextCredits, vault_unlocked: true }).eq("id", user.id);
  if (error) return res.status(500).json({ error: "보관함 개방 처리 실패" });
  res.json({ ok: true, vault_unlocked: true, credits: nextCredits });
});

app.delete("/api/history/:id", async (req, res) => {
  const user = await getAuthUser(req);
  if (!user) return res.status(401).json({ error: "로그인이 필요합니다." });
  await supabase.from("saju_history").delete().eq("id", Number(req.params.id)).eq("user_id", user.id);
  res.json({ ok: true });
});
const STEM_INFO = {
  갑: { hanja: "甲", element: "목", yinYang: "양", title: "큰 소나무(갑목)" },
  을: { hanja: "乙", element: "목", yinYang: "음", title: "유연한 화초(을목)" },
  병: { hanja: "丙", element: "화", yinYang: "양", title: "찬란한 태양(병화)" },
  정: { hanja: "丁", element: "화", yinYang: "음", title: "은은한 촛불(정화)" },
  무: { hanja: "戊", element: "토", yinYang: "양", title: "묵직한 태산(무토)" },
  기: { hanja: "己", element: "토", yinYang: "음", title: "비옥한 대지(기토)" },
  경: { hanja: "庚", element: "금", yinYang: "양", title: "단단한 원석(경금)" },
  신: { hanja: "辛", element: "금", yinYang: "음", title: "빛나는 보석(신금)" },
  임: { hanja: "壬", element: "수", yinYang: "양", title: "깊고 넓은 바다(임수)" },
  계: { hanja: "癸", element: "수", yinYang: "음", title: "촉촉한 봄비(계수)" },
};

const BRANCH_INFO = {
  자: { hanja: "子", element: "수", animal: "쥐" }, 축: { hanja: "丑", element: "토", animal: "소" },
  인: { hanja: "寅", element: "목", animal: "호랑이" }, 묘: { hanja: "卯", element: "목", animal: "토끼" },
  진: { hanja: "辰", element: "토", animal: "용" }, 사: { hanja: "巳", element: "화", animal: "뱀" },
  오: { hanja: "午", element: "화", animal: "말" }, 미: { hanja: "未", element: "토", animal: "양" },
  신: { hanja: "申", element: "금", animal: "원숭이" }, 유: { hanja: "酉", element: "금", animal: "닭" },
  술: { hanja: "戌", element: "토", animal: "개" }, 해: { hanja: "亥", element: "수", animal: "돼지" },
};

function parsePillar(koreanPillar) {
  if (!koreanPillar || typeof koreanPillar !== "string" || koreanPillar.length < 2) return null;
  const stem = koreanPillar[0], branch = koreanPillar[1];
  const sInfo = STEM_INFO[stem] || { hanja: "?", element: "토", yinYang: "양", title: stem };
  const bInfo = BRANCH_INFO[branch] || { hanja: "?", element: "토", animal: "" };
  return { korean: koreanPillar, hanja: `${sInfo.hanja}${bInfo.hanja}`, stem: { korean: stem, ...sInfo }, branch: { korean: branch, ...bInfo } };
}

function calculateElements(pillars, includeHour) {
  const counts = { 목: 0, 화: 0, 토: 0, 금: 0, 수: 0 };
  const active = includeHour ? [pillars.year, pillars.month, pillars.day, pillars.hour] : [pillars.year, pillars.month, pillars.day];
  for (const p of active) {
    if (!p) continue;
    counts[p.stem.element] = (counts[p.stem.element] || 0) + 1;
    counts[p.branch.element] = (counts[p.branch.element] || 0) + 1;
  }
  const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
  const distribution = Object.entries(counts).map(([name, count]) => ({ name, count, percent: Math.round((count / total) * 100) }));
  const sorted = [...distribution].sort((a, b) => b.count - a.count);
  return { counts, distribution, dominant: sorted[0].name, lacking: sorted.filter((e) => e.count === 0).map((e) => e.name), weakest: sorted[sorted.length - 1].name };
}

function extractSpecialBadges(pillars, includeHour) {
  const badges = [];
  const list = includeHour ? [pillars.year, pillars.month, pillars.day, pillars.hour] : [pillars.year, pillars.month, pillars.day];
  const stems = list.filter(Boolean).map((p) => p.stem.korean);
  const branches = list.filter(Boolean).map((p) => p.branch.korean);
  const dayStem = pillars.day.stem.korean;

  const gwiinMap = { 갑: ["축", "미"], 무: ["축", "미"], 경: ["축", "미"], 을: ["자", "신"], 기: ["자", "신"], 병: ["해", "유"], 정: ["해", "유"], 신: ["인", "오"], 임: ["사", "묘"], 계: ["사", "묘"] };
  if ((gwiinMap[dayStem] || []).some((b) => branches.includes(b))) badges.push({ type: "good", text: "✨ 천을귀인" });
  for (const [a, b] of [["갑", "기"], ["을", "경"], ["병", "신"], ["정", "임"], ["무", "계"]]) if (stems.includes(a) && stems.includes(b)) badges.push({ type: "hap", text: `💫 ${a}${b} 천간합` });
  for (const [a, b] of [["자", "축"], ["인", "해"], ["묘", "술"], ["진", "유"], ["사", "신"], ["오", "미"]]) if (branches.includes(a) && branches.includes(b)) badges.push({ type: "hap", text: `💛 ${a}${b} 육합` });
  for (const [a, b] of [["자", "오"], ["축", "미"], ["인", "신"], ["묘", "유"], ["진", "술"], ["사", "해"]]) if (branches.includes(a) && branches.includes(b)) badges.push({ type: "chung", text: `⚡ ${a}${b}충` });
  if (branches.some((b) => ["자", "오", "묘", "유"].includes(b))) badges.push({ type: "sinsal", text: "🌸 도화 기운" });
  if (branches.some((b) => ["인", "신", "사", "해"].includes(b))) badges.push({ type: "sinsal", text: "🐎 역마 기운" });
  if (branches.some((b) => ["진", "술", "축", "미"].includes(b))) badges.push({ type: "sinsal", text: "🎨 화개 기운" });
  return badges.slice(0, 6);
}

const LITE_SAJU_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    personaTitle: { type: Type.STRING }, todayScore: { type: Type.INTEGER }, todayKeyword: { type: Type.STRING },
    todayFortune: { type: Type.STRING }, briefSajuSummary: { type: Type.STRING },
    luckyColor: { type: Type.STRING }, luckyNumber: { type: Type.STRING }, oneLineAdvice: { type: Type.STRING },
  },
  required: ["personaTitle", "todayScore", "todayKeyword", "todayFortune", "briefSajuSummary", "luckyColor", "luckyNumber", "oneLineAdvice"],
};

// 4가지 상품 공통 1만자+ 스키마 (전반부 5,500자+)
const PROD_PART1_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    personaTitle: { type: Type.STRING },
    scoreBadge: { type: Type.INTEGER, description: "해당 운세 또는 궁합 핵심 지수 (65~99)" },
    keywords: { type: Type.ARRAY, items: { type: Type.STRING } },
    executiveSummary: { type: Type.STRING, description: "핵심 총평 (최소 1,000자 이상, 줄바꿈 포함)" },
    overviewDeep: { type: Type.STRING, description: "해당 상품(종합사주/대운/궁합/2027신년운세)의 명리학적 정밀 본론 분석 (최소 2,400자 이상, [소제목] 구분)" },
    wealthDeep: { type: Type.STRING, description: "이 상품 관점에서의 재물·주식·부동산·투자·돈의 흐름 정밀 분석 (최소 2,200자 이상, [소제목] 구분)" },
    luckyGuide: {
      type: Type.OBJECT,
      properties: { colorName: { type: Type.STRING }, colorHex: { type: Type.STRING }, numbers: { type: Type.STRING }, direction: { type: Type.STRING }, luckyItem: { type: Type.STRING }, dailyRitual: { type: Type.STRING } },
      required: ["colorName", "colorHex", "numbers", "direction", "luckyItem", "dailyRitual"],
    },
  },
  required: ["personaTitle", "scoreBadge", "keywords", "executiveSummary", "overviewDeep", "wealthDeep", "luckyGuide"],
};

// 4가지 상품 공통 1만자+ 스키마 (후반부 5,500자+)
const PROD_PART2_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    loveDeep: { type: Type.STRING, description: "이 상품 관점에서의 연애·결혼·배우자궁·인연·대인관계 정밀 분석 (최소 2,200자 이상, [소제목] 구분)" },
    careerDeep: { type: Type.STRING, description: "이 상품 관점에서의 직업·커리어·이직·승진·사업·성공 전략 정밀 분석 (최소 2,200자 이상, [소제목] 구분)" },
    answerDeep: { type: Type.STRING, description: "의뢰인의 질문과 해당 상품의 최종 행동 로드맵 및 시기별 주의점 (최소 1,400자 이상, [소제목] 구분)" },
    monthly2027: {
      type: Type.ARRAY,
      description: "2027년 정미년 1~12월 월별 요약 카드 12개",
      items: {
        type: Type.OBJECT,
        properties: { month: { type: Type.INTEGER }, grade: { type: Type.STRING }, keyword: { type: Type.STRING }, tip: { type: Type.STRING } },
        required: ["month", "grade", "keyword", "tip"],
      },
    },
  },
  required: ["loveDeep", "careerDeep", "answerDeep", "monthly2027"],
};

async function callGeminiFast({ apiKey, systemInstruction, prompt, schema, maxTokens }) {
  const ai = new GoogleGenAI({ apiKey });
  const errors = [];
  for (const model of MODEL_CANDIDATES) {
    for (let retry = 0; retry < 2; retry++) {
      try {
        const config = { systemInstruction, temperature: 0.75, maxOutputTokens: maxTokens, httpOptions: { timeout: 60000 } };
        if (schema) { config.responseMimeType = "application/json"; config.responseSchema = schema; }
        const res = await ai.models.generateContent({ model, contents: prompt, config });
        return { text: res.text, model };
      } catch (err) {
        const msg = err?.message || String(err);
        errors.push(`${model}: ${err?.status || msg.slice(0, 60)}`);
        if (msg.includes("404") || msg.includes("NOT_FOUND")) break;
        await new Promise((r) => setTimeout(r, 2500));
      }
    }
  }
  throw new Error(errors.join(" | "));
}

function buildChartObject(input) {
  const sajuRaw = calculateFourPillars({
    year: Number(input.year), month: Number(input.month), day: Number(input.day),
    hour: input.unknownTime ? 12 : Number(input.hour ?? 12), minute: input.unknownTime ? 0 : Number(input.minute ?? 0),
    isLunar: Boolean(input.isLunar), isLeapMonth: Boolean(input.isLunar && input.isLeapMonth),
    gender: input.gender === "male" ? "male" : "female", dayBoundary: input.dayBoundary || "midnight",
    ...(input.useTrueSolarTime !== false && !input.unknownTime ? { trueSolarTime: { longitude: 127.5, applyEquationOfTime: true, applyHistoricalDst: true } } : {}),
  });
  const obj = sajuRaw.toObject();
  const pillars = { year: parsePillar(obj.year), month: parsePillar(obj.month), day: parsePillar(obj.day), hour: input.unknownTime ? null : parsePillar(obj.hour) };
  const elements = calculateElements(pillars, !input.unknownTime);
  const specialBadges = extractSpecialBadges(pillars, !input.unknownTime);
  const luckPillars = (sajuRaw.luckPillars?.pillars || []).slice(0, 8).map((lp) => ({
    age: lp.age, korean: lp.korean || lp.pillar, hanja: parsePillar(lp.korean || lp.pillar)?.hanja || "",
  }));
  return { sajuRaw, chart: { pillars, tenGods: sajuRaw.tenGods || {}, voidBranches: sajuRaw.voidBranches || [], specialBadges, elements, luckPillars: { forward: sajuRaw.luckPillars?.forward ?? true, startAge: sajuRaw.luckPillars?.startAge ?? 1, list: luckPillars } } };
}

const PRODUCT_GUIDES = {
  saju: "【상품 1: 정통 종합 사주】 타고난 사주 원국·격국·용신·희신·지장간·12운성·합충형파해를 근간으로 평생의 종합 기질, 재물·투자 DNA, 연애·배우자궁, 커리어·이직 적성까지 총 1만자 이상 깊이 있게 해부하세요.",
  daewoon: "【상품 2: 10년 대운 정밀 풀이】 인생을 10년 단위로 나누어 초년·현재 대운·다음 대운의 전환점을 집중 분석하고, 현재 대운과 다가올 대운 속에서 재물·투자, 연애·결혼, 커리어·이직의 승부 타이밍을 총 1만자 이상 작성하세요.",
  compat: "【상품 3: 2인 정밀 궁합】 두 사람의 일간·일지·오행 상생상극·겉궁합/속궁합을 비교하여, 두 사람이 함께할 때의 종합 인연, 재물·투자 합(돈 복), 연애·갈등 해결, 커리어·일적 시너지까지 총 1만자 이상 작성하세요.",
  newyear: "【상품 4: 2027년 정미년 신년운세】 다가올 2027년 정미년(丁未年)의 세운과 본인 사주의 합충을 중심으로 2027년 한 해 총운, 재물·투자, 연애·인연, 커리어·이직 전략과 1~12월 월별 흐름을 총 1만자 이상 상세히 작성하세요.",
};

app.post("/api/saju", async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey.includes("your_gemini")) return res.status(500).json({ error: "GEMINI_API_KEY를 설정해주세요." });

    const authUser = await getAuthUser(req);
    const body = req.body;
    const isLite = body.mode === "lite";
    const productType = isLite ? "lite" : (["saju", "daewoon", "compat", "newyear"].includes(body.productType) ? body.productType : "saju");

    if (!isLite && !authUser) return res.status(401).json({ error: "이 프리미엄 풀이는 카카오 로그인 후 이용하실 수 있습니다." });
    if (!isLite && REQUIRE_CREDITS && authUser.credits <= 0) return res.status(402).json({ error: "보유한 이용권(990원)이 부족합니다." });
    if (!body.year || !body.month || !body.day) return res.status(400).json({ error: "생년월일을 입력해주세요." });
    if (productType === "compat" && !body.partner?.year) return res.status(400).json({ error: "상대방 생년월일을 입력해주세요." });

    let builtA, builtB = null;
    try {
      builtA = buildChartObject(body);
      if (productType === "compat") builtB = buildChartObject(body.partner);
    } catch (e) { return res.status(400).json({ error: `날짜 오류: 음력/윤달 여부를 확인해주세요. (${e.message})` }); }

    const { sajuRaw, chart } = builtA;
    const currentYear = new Date().getFullYear();
    const approxKoreanAge = currentYear - Number(body.year) + 1;
    const koreaTodayText = new Date().toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric", weekday: "long" });

    const formatPerson = (label, input, b) => {
      const p = b.chart.pillars, tg = b.chart.tenGods, el = b.chart.elements;
      return `[${label}: ${input.name || "귀하"} / ${input.gender === "male" ? "남" : "여"} / ${input.isLunar ? "음력" : "양력"} ${input.year}.${input.month}.${input.day} ${input.unknownTime ? "시간미상" : `${input.hour}:${input.minute}`}]
- 원국: ${p.year.korean}(${p.year.hanja}) ${p.month.korean}(${p.month.hanja}) ${p.day.korean}(${p.day.hanja}) ${p.hour ? p.hour.korean + "(" + p.hour.hanja + ")" : "시주미상"}
- 일간: ${p.day.stem.title} / 십신: 년(${tg.year?.stem}/${tg.year?.branch}) 월(${tg.month?.stem}/${tg.month?.branch}) 일지(${tg.day?.branch}) 시(${tg.hour?.stem || "-"}/${tg.hour?.branch || "-"})
- 오행: 목${el.counts["목"]} 화${el.counts["화"]} 토${el.counts["토"]} 금${el.counts["금"]} 수${el.counts["수"]} (강:${el.dominant}, 약:${el.lacking.join(",") || el.weakest})
- 특수/공망: ${b.chart.specialBadges.map((x) => x.text).join(",")} | 공망:${b.chart.voidBranches.join(",")}
- 지장간:${JSON.stringify(b.sajuRaw.hiddenStems)} | 12운성:${JSON.stringify(b.sajuRaw.twelveStages)} | 합충:${JSON.stringify(b.sajuRaw.relations)}
- 대운(${b.chart.luckPillars.forward ? "순행" : "역행"}, 대운수${b.chart.luckPillars.startAge}): ${b.chart.luckPillars.list.map((l) => `${l.age}세(${l.korean})`).join("→")}`;
    };

    const fullDataText = `${formatPerson("본인", body, builtA)}
${builtB ? `\n[관계: ${body.relationType || "연인·결혼"}]\n${formatPerson("상대방", body.partner, builtB)}` : ""}
[오늘 날짜] ${koreaTodayText} (본인 한국나이 약 ${approxKoreanAge}세)
[질문] ${(body.customQuestion || "").trim() || "전체 영역을 상세히 알고 싶습니다."}`;

    const jobId = crypto.randomUUID();
    sajuJobs.set(jobId, { status: "processing", createdAt: Date.now() });

    (async () => {
      try {
        let reading, usedModel;
        if (isLite) {
          const r = await callGeminiFast({
            apiKey, systemInstruction: `당신은 '별빛운세정원'입니다. 오늘(${koreaTodayText})의 운세와 간단 사주 요약을 작성하세요.`,
            prompt: `${formatPerson("본인", body, builtA)}\n\n오늘의 운세 JSON 작성.`, schema: LITE_SAJU_SCHEMA, maxTokens: 2048,
          });
          reading = JSON.parse(String(r.text || "{}").replace(/^```json\s*/i, "").replace(/```$/g, "").trim());
          usedModel = r.model;
        } else {
          const sys = `당신은 한국 최고 명리학 대가 '별빛운세정원'입니다. ${PRODUCT_GUIDES[productType]}
반드시 전체 텍스트 합이 공백 포함 **한국어 10,000자 이상**이 되도록 각 항목 최소 분량을 꽉 채워 쓰고, [소제목]과 줄바꿈(\\n\\n)으로 작성하세요.`;

          const p1 = await callGeminiFast({
            apiKey, systemInstruction: sys,
            prompt: `${fullDataText}\n\n[전반부: 핵심 총평 + 본론 정밀 분석 + 재물/투자운 + 개운 처방] JSON(최소 5,500자 이상)을 작성해주세요.`,
            schema: PROD_PART1_SCHEMA, maxTokens: 12288,
          });
          await new Promise((r) => setTimeout(r, 700));
          const p2 = await callGeminiFast({
            apiKey, systemInstruction: sys,
            prompt: `${fullDataText}\n\n[후반부: 연애/인연운 + 커리어/이직운 + 최종 해답/로드맵 + 2027년 12개월 월별 카드] JSON(최소 5,500자 이상)을 작성해주세요.`,
            schema: PROD_PART2_SCHEMA, maxTokens: 12288,
          });
          const part1 = JSON.parse(String(p1.text || "{}").replace(/^```json\s*/i, "").replace(/```$/g, "").trim());
          const part2 = JSON.parse(String(p2.text || "{}").replace(/^```json\s*/i, "").replace(/```$/g, "").trim());
          reading = { ...part1, ...part2 };
          usedModel = p1.model;
        }

        const totalChars = isLite
          ? (reading.todayFortune?.length || 0) + (reading.briefSajuSummary?.length || 0)
          : [reading.executiveSummary, reading.overviewDeep, reading.wealthDeep, reading.loveDeep, reading.careerDeep, reading.answerDeep].filter(Boolean).join("").length;

        const birthText = `${body.year}.${String(body.month).padStart(2, "0")}.${String(body.day).padStart(2, "0")} ${body.unknownTime ? "시간 미상" : `${String(body.hour).padStart(2, "0")}:${String(body.minute).padStart(2, "0")}`}`;
        const resultPayload = {
          mode: isLite ? "lite" : "full",
          productType,
          meta: {
            name: body.name || "귀하", partnerName: body.partner?.name || "", relationType: body.relationType || "",
            gender: body.gender || "female", solarOrLunar: body.isLunar ? (body.isLeapMonth ? "음력(윤달)" : "음력") : "양력",
            birthText, todayText: koreaTodayText, approxKoreanAge, model: usedModel, totalChars,
          },
          chart, partnerChart: builtB?.chart || null, reading,
        };

        if (authUser && supabase) {
          const titleMap = { lite: "오늘의 운세", saju: "정통 종합사주", daewoon: "10년 대운", compat: `궁합(${body.partner?.name || "상대"})`, newyear: "2027 신년운세" };
          await supabase.from("saju_history").insert({
            user_id: authUser.id, mode: productType, subject_name: `${body.name || "귀하"} · ${titleMap[productType]}`,
            birth_summary: `${resultPayload.meta.solarOrLunar} ${birthText}`, result_json: resultPayload,
          });
          if (!isLite && REQUIRE_CREDITS) await supabase.from("users").update({ credits: authUser.credits - 1 }).eq("id", authUser.id);
        }
        sajuJobs.set(jobId, { status: "done", result: resultPayload, createdAt: Date.now() });
      } catch (bgErr) {
        sajuJobs.set(jobId, { status: "error", error: `AI 분석 오류: ${bgErr?.message}`, createdAt: Date.now() });
      }
    })();

    res.json({ jobId });
  } catch (err) {
    res.status(500).json({ error: `오류: ${err?.message}` });
  }
});

app.post("/api/saju/followup", async (req, res) => {
  try {
    const user = await getAuthUser(req);
    if (!user) return res.status(401).json({ error: "카카오 로그인 후 이용 가능합니다." });
    if (Number(user.followup_credits || 0) <= 0) {
      return res.status(402).json({ needUnlock: true, error: "무료 추가 질문 1회를 모두 사용하셨습니다. 이용권 1매로 2회를 추가할 수 있습니다." });
    }
    const { contextSummary, question } = req.body;
    if (!question?.trim()) return res.status(400).json({ error: "질문을 입력해주세요." });
    const aiRes = await callGeminiFast({
      apiKey: process.env.GEMINI_API_KEY,
      systemInstruction: "당신은 사주 상담가 '별빛운세정원'입니다. 아래 사주 정보를 바탕으로 추가 질문에 4~6문장으로 명쾌하게 답해주세요.",
      prompt: `[사주 요약]\n${contextSummary}\n\n[질문]\n${question}`, schema: null, maxTokens: 1024,
    });
    const nextFollowup = Math.max(0, Number(user.followup_credits || 0) - 1);
    if (supabase) await supabase.from("users").update({ followup_credits: nextFollowup }).eq("id", user.id);
    res.json({ answer: String(aiRes.text || "").replace(/\*\*/g, ""), followup_credits: nextFollowup });
  } catch { res.status(500).json({ error: "잠시 후 다시 눌러주세요." }); }
});

app.post("/api/saju/followup/unlock", async (req, res) => {
  const user = await getAuthUser(req);
  if (!user) return res.status(401).json({ error: "카카오 로그인 후 이용 가능합니다." });
  if (!supabase) return res.status(500).json({ error: "DB 미연결" });
  if (Number(user.credits || 0) < 1) return res.status(402).json({ error: "보유한 이용권이 부족합니다." });
  const nextCredits = Number(user.credits) - 1;
  const nextFollowup = Number(user.followup_credits || 0) + 2;
  const { error } = await supabase.from("users").update({ credits: nextCredits, followup_credits: nextFollowup }).eq("id", user.id);
  if (error) return res.status(500).json({ error: "추가 질문 충전에 실패했습니다." });
  res.json({ ok: true, credits: nextCredits, followup_credits: nextFollowup });
});

app.get("/api/saju/status/:jobId", async (req, res) => {
  const job = sajuJobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ status: "error", error: "작업 시간이 초과되었습니다." });
  if (job.status === "done") {
    sajuJobs.delete(req.params.jobId);
    if (job.result?.mode !== "lite" && supabase) {
      const authUser = await getAuthUser(req);
      if (authUser) {
        await supabase.from("users").update({ followup_credits: Number(authUser.followup_credits || 0) + 1 }).eq("id", authUser.id);
      }
    }
    return res.json({ status: "done", data: job.result });
  }
  if (job.status === "error") { sajuJobs.delete(req.params.jobId); return res.json({ status: "error", error: job.error }); }
  res.json({ status: "processing" });
});

function escHtmlServer(s) {
  return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
app.post("/api/report/unlock", async (req, res) => {
  const user = await getAuthUser(req);
  if (!user) return res.status(401).json({ error: "카카오 로그인 후 이용 가능합니다." });
  if (!supabase) return res.status(500).json({ error: "DB 미연결" });
  if (Number(user.credits || 0) < 1) return res.status(402).json({ error: "PDF 소장에는 이용권 1매가 필요합니다." });
  const nextCredits = Number(user.credits) - 1;
  const { error } = await supabase.from("users").update({ credits: nextCredits }).eq("id", user.id);
  if (error) return res.status(500).json({ error: "이용권 차감 처리 실패" });
  res.json({ ok: true, credits: nextCredits });
});
const reportDownloads = new Map();

async function ensureKoreanFonts() {
  const fs = await import("node:fs/promises");
  const regPath = "/tmp/NanumGothic-Regular.ttf";
  const boldPath = "/tmp/NanumGothic-Bold.ttf";
  const fetchIfMissing = async (filePath, url) => {
    try {
      const st = await fs.stat(filePath);
      if (st.size > 100000) return;
    } catch {}
    const r = await fetch(url);
    if (!r.ok) throw new Error("폰트 다운로드 실패");
    const buf = Buffer.from(await r.arrayBuffer());
    await fs.writeFile(filePath, buf);
  };
  await Promise.all([
    fetchIfMissing(regPath, "https://github.com/google/fonts/raw/main/ofl/nanumgothic/NanumGothic-Regular.ttf"),
    fetchIfMissing(boldPath, "https://github.com/google/fonts/raw/main/ofl/nanumgothic/NanumGothic-Bold.ttf"),
  ]);
  return { regPath, boldPath };
}

function cleanPdfText(s) {
  return String(s || "").replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "").trim();
}

async function buildSajuPdfBuffer({ title, sections }) {
  const { regPath, boldPath } = await ensureKoreanFonts();
  return await new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 48, bufferPages: true });
    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.registerFont("KR", regPath);
    doc.registerFont("KR-Bold", boldPath);

    doc.font("KR-Bold").fontSize(11).fillColor("#b45309").text("별빛운세정원 (星光庭園) · 정통 명리 리포트");
    doc.moveDown(0.3);
    doc.font("KR-Bold").fontSize(18).fillColor("#111827").text(cleanPdfText(title || "정통 사주 리포트"), { lineGap: 4 });
    doc.moveDown(0.4);
    doc.moveTo(48, doc.y).lineTo(doc.page.width - 48, doc.y).strokeColor("#d97706").lineWidth(1.2).stroke();
    doc.moveDown(1);

    for (const sec of sections) {
      const bodyText = cleanPdfText(sec?.text);
      if (!bodyText) continue;
      if (doc.y > doc.page.height - 130) doc.addPage();
      doc.font("KR-Bold").fontSize(13).fillColor("#92400e").text(cleanPdfText(sec?.heading), { lineGap: 3 });
      doc.moveDown(0.3);
      doc.font("KR").fontSize(10.5).fillColor("#1f2937").text(bodyText, { lineGap: 5 });
      doc.moveDown(1.1);
    }

    const range = doc.bufferedPageRange();
    for (let i = 0; i < range.count; i++) {
      doc.switchToPage(i);
      doc.font("KR").fontSize(9).fillColor("#6b7280").text(
        `- ${i + 1} / ${range.count} -`,
        48,
        doc.page.height - 34,
        { width: doc.page.width - 96, align: "center", lineBreak: false }
      );
    }
    doc.end();
  });
}

app.post("/api/report/prepare", async (req, res) => {
  try {
    const data = req.body || {};
    const name = String(data.name || "귀하").replace(/[\\/:*?"<>|]/g, "");
    const title = String(data.title || "정통 사주 리포트");
    const sections = Array.isArray(data.sections) ? data.sections : [];
    const pdfBuffer = await buildSajuPdfBuffer({ title, sections });
    const id = crypto.randomUUID();
    reportDownloads.set(id, { pdfBuffer, name, createdAt: Date.now() });
    for (const [k, v] of reportDownloads) {
      if (Date.now() - v.createdAt > 10 * 60 * 1000) reportDownloads.delete(k);
    }
    res.json({ downloadUrl: `/api/report/download/${id}` });
  } catch (e) {
    console.error("PDF error:", e);
    res.status(500).json({ error: "PDF 리포트 생성 중 오류가 발생했습니다." });
  }
});

app.get("/api/report/download/:id", (req, res) => {
  const item = reportDownloads.get(req.params.id);
  if (!item) return res.status(404).send("다운로드 링크가 만료되었습니다. 다시 저장하기를 눌러주세요.");
  const encoded = encodeURIComponent(`별빛운세정원_${item.name}_사주리포트.pdf`);
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="saju_report.pdf"; filename*=UTF-8''${encoded}`);
  res.send(item.pdfBuffer);
});
function checkAdmin(req, res) {
  const pin = req.headers["x-admin-pin"] || req.query.pin || req.body?.adminPin;
  const validPin = process.env.ADMIN_PIN || "9900";
  if (String(pin) !== String(validPin)) {
    res.status(403).json({ error: "관리자 PIN이 올바르지 않습니다." });
    return false;
  }
  return true;
}

app.get("/api/admin/dashboard", async (req, res) => {
  if (!checkAdmin(req, res)) return;
  if (!supabase) return res.status(500).json({ error: "DB 미연결" });
  const [{ data: users }, { data: history }, { data: stats }, { data: payments }] = await Promise.all([
    supabase.from("users").select("id, kakao_id, nickname, credits, created_at").order("created_at", { ascending: false }).limit(300),
    supabase.from("saju_history").select("id, user_id, mode, subject_name, birth_summary, created_at").order("created_at", { ascending: false }).limit(50),
    supabase.from("site_stats").select("count").eq("id", "visits").maybeSingle(),
    supabase.from("payments").select("id, user_id, amount, credits_added, product_name, method, status, created_at").order("created_at", { ascending: false }).limit(300),
  ]);
  res.json({
    visits: stats?.count || fallbackVisits,
    users: users || [],
    history: history || [],
    payments: payments || [],
  });
});

app.get("/api/admin/users/:id/detail", async (req, res) => {
  if (!checkAdmin(req, res)) return;
  if (!supabase) return res.status(500).json({ error: "DB 미연결" });
  const userId = Number(req.params.id);
  const [{ data: user }, { data: payments }, { data: history }] = await Promise.all([
    supabase.from("users").select("id, kakao_id, nickname, credits, created_at").eq("id", userId).maybeSingle(),
    supabase.from("payments").select("id, order_id, amount, credits_added, product_name, method, status, created_at").eq("user_id", userId).order("created_at", { ascending: false }),
    supabase.from("saju_history").select("id, mode, subject_name, birth_summary, created_at").eq("user_id", userId).order("created_at", { ascending: false }),
  ]);
  if (!user) return res.status(404).json({ error: "회원을 찾을 수 없습니다." });
  res.json({ user, payments: payments || [], history: history || [] });
});
app.post("/api/admin/users/:id/credits", async (req, res) => {
  if (!checkAdmin(req, res)) return;
  const userId = Number(req.params.id);
  const delta = Number(req.body.delta || 0);
  const { data: u } = await supabase.from("users").select("credits").eq("id", userId).single();
  if (!u) return res.status(404).json({ error: "회원을 찾을 수 없습니다." });
  const nextCredits = Math.max(0, Number(u.credits || 0) + delta);
 await supabase.from("users").update({ credits: nextCredits }).eq("id", userId);
  res.json({ credits: nextCredits });
});

function maskNickname(name) {
  const s = String(name || "별빛회원").trim();
  if (s.length <= 1) return s + "*";
  if (s.length === 2) return s[0] + "*";
  return s[0] + "*".repeat(Math.min(4, s.length - 2)) + s[s.length - 1];
}

app.get("/api/reviews", async (req, res) => {
  if (!supabase) return res.json({ reviews: [], avgRating: 0, totalCount: 0 });
  const { data, error } = await supabase
    .from("reviews")
    .select("id, nickname, rating, product_name, content, created_at")
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) return res.json({ reviews: [], avgRating: 0, totalCount: 0 });
  const list = (data || []).map((r) => ({
    id: r.id,
    nickname: maskNickname(r.nickname),
    rating: Number(r.rating || 5),
    product_name: r.product_name || "정통 종합사주",
    content: r.content,
    created_at: r.created_at,
  }));
  const avg = list.length ? Number((list.reduce((s, r) => s + r.rating, 0) / list.length).toFixed(1)) : 0;
  res.json({ reviews: list, avgRating: avg, totalCount: list.length });
});

app.post("/api/reviews", async (req, res) => {
  const user = await getAuthUser(req);
  if (!user) return res.status(401).json({ error: "카카오 로그인 후 후기를 작성할 수 있습니다." });
  if (!supabase) return res.status(500).json({ error: "DB 미연결" });
  const rating = Math.min(5, Math.max(1, Number(req.body?.rating || 5)));
  const product_name = String(req.body?.product_name || "정통 종합사주").slice(0, 30);
  const content = String(req.body?.content || "").trim();
  if (content.length < 5) return res.status(400).json({ error: "후기는 5자 이상 작성해주세요." });
  if (content.length > 200) return res.status(400).json({ error: "후기는 200자 이하로 작성해주세요." });

  const { data, error } = await supabase
    .from("reviews")
    .insert({ user_id: user.id, nickname: user.nickname || "별빛회원", rating, product_name, content })
    .select("id, nickname, rating, product_name, content, created_at")
    .single();
  if (error) return res.status(500).json({ error: "후기 저장에 실패했습니다." });
  res.json({ review: { ...data, nickname: maskNickname(data.nickname) } });
});

app.listen(PORT, "0.0.0.0", () => console.log(`✨ 별빛운세정원 서버 실행: http://0.0.0.0:${PORT}`));
const PRICE_MAP = { 1: 990, 5: 4690, 10: 8900 };

app.post("/api/payment/complete", async (req, res) => {
  try {
    const user = await getAuthUser(req);
    if (!user) return res.status(401).json({ error: "카카오 로그인 후 이용해 주세요." });
    if (!supabase) return res.status(500).json({ error: "DB 미연결" });

    const { paymentId, amount } = req.body || {};
    const addCredits = Number(amount);
    const expectedPrice = PRICE_MAP[addCredits];
    if (!paymentId || !expectedPrice) return res.status(400).json({ error: "잘못된 결제 요청입니다." });

    const secret = process.env.PORTONE_API_SECRET;
    if (!secret) return res.status(500).json({ error: "PORTONE_API_SECRET 환경변수가 설정되지 않았습니다." });

    const pRes = await fetch(`https://api.portone.io/payments/${encodeURIComponent(String(paymentId))}`, {
      headers: { Authorization: `PortOne ${secret}` },
    });
    const payment = await pRes.json();
    if (!pRes.ok || payment.status !== "PAID") {
      return res.status(400).json({ error: "결제가 완료되지 않았습니다." });
    }
    if (Number(payment.amount?.total) !== expectedPrice) {
      return res.status(400).json({ error: "결제 금액이 일치하지 않습니다." });
    }

    const isTest = payment.channel?.type === "TEST";
    if (isTest && String(user.kakao_id) !== "9999990001") {
      return res.status(403).json({ error: "현재 심사용 테스트 결제 모드입니다. 정식 오픈 후 실결제로 이용해 주세요." });
    }

    const { data: dup } = await supabase.from("payments").select("id").eq("order_id", String(paymentId)).maybeSingle();
    if (dup) return res.json({ ok: true, alreadyProcessed: true, credits: user.credits });

    const methodName = payment.method?.provider || payment.method?.type || "간편결제/카드";
    await supabase.from("payments").insert({
      user_id: user.id,
      order_id: String(paymentId),
      amount: expectedPrice,
      credits_added: addCredits,
      product_name: `${addCredits}이용권`,
      method: methodName,
      status: isTest ? "test" : "paid",
    });

    const nextCredits = Number(user.credits || 0) + addCredits;
    await supabase.from("users").update({ credits: nextCredits }).eq("id", user.id);
    res.json({ ok: true, credits: nextCredits, isTest });
  } catch (e) {
    console.error("payment verify error:", e);
    res.status(500).json({ error: "결제 검증 중 오류가 발생했습니다." });
  }
});
app.post("/api/charge/test", async (req, res) => {
  const user = await getAuthUser(req);
  if (!user) return res.status(401).json({ error: "카카오 로그인 후 이용해 주세요." });
  const { amount, adminPin } = req.body;
  const validPin = process.env.ADMIN_PIN || "9900";
  if (String(adminPin) !== String(validPin)) {
    return res.status(403).json({ error: "현재 정식 카드결제(PG) 연동 준비 중입니다. (관리자 PIN이 일치하지 않습니다.)" });
  }
  const add = [1, 5, 10].includes(Number(amount)) ? Number(amount) : 1;
  const nextCredits = Number(user.credits || 0) + add;
  await supabase.from("users").update({ credits: nextCredits }).eq("id", user.id);
  res.json({ credits: nextCredits });
});

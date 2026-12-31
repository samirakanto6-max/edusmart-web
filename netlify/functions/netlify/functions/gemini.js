export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method Not Allowed" }) };
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "সার্ভারে API Key সেট করা নেই।" })
    };
  }

  try {
    const { prompt, mode = "note", cls = "", topic = "" } = JSON.parse(event.body || "{}");

    const modeRules = {
      note: "বাংলায় পরিষ্কার হেডিং, বুলেট পয়েন্ট ও সংজ্ঞা দিয়ে নোট তৈরি করো।",
      summary: "মাত্র ৫-৭টি সহজ পয়েন্টে মূল সারসংক্ষেপ লেখো।",
      revision: "পরীক্ষার আগে দ্রুত ঝালিয়ে নেওয়ার মতো গুরুত্বপূর্ণ লাইন ও সূত্র দাও।",
      bilingual: "প্রতিটি পয়েন্ট বাংলা ও ইংরেজি—দুই ভাষাতেই পাশাপাশি বা নিচে নিচে লেখো।"
    };

    const rule = modeRules[mode] || modeRules.note;
    const cleanTopic = String(topic || prompt || "").slice(0, 800);

    const finalPrompt = [
      `শ্রেণি: ${cls || "NCTB"}`,
      `টপিক: ${cleanTopic}`,
      `নিয়ম: ${rule}`,
      "অপ্রয়োজনীয় ভূমিকা বাদ দাও, সরাসরি পড়ার উপযোগী আউটপুট দাও।"
    ].join("\n");

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000); // ২০ সেকেন্ডে টাইমআউট

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ parts: [{ text: finalPrompt }] }]
      })
    });

    clearTimeout(timer);

    const data = await res.json();
    if (!res.ok) {
      return {
        statusCode: res.status,
        body: JSON.stringify({ error: "সার্ভার এখন ব্যস্ত, কিছুক্ষণ পর আবার চেষ্টা করুন।" })
      };
    }

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    };
  } catch (err) {
    const isTimeout = err?.name === "AbortError";
    return {
      statusCode: isTimeout ? 504 : 500,
      body: JSON.stringify({
        error: isTimeout
          ? "সময় বেশি লাগছে। পুরো অধ্যায়ের বদলে ছোট একটি টপিক লিখে আবার চেষ্টা করুন।"
          : "নেটওয়ার্কে সমস্যা হয়েছে। ইন্টারনেট চেক করে আবার চেষ্টা করুন।"
      })
    };
  }
}

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method Not Allowed" }) };
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "Server-e GEMINI_API_KEY set kora nai." })
    };
  }

  try {
    const { prompt = "", mode = "note", cls = "", topic = "" } = JSON.parse(event.body || "{}");

    const modeRules = {
      note: "Banglay porishkar heading, bullet point o songkha diye note banao.",
      important: "Porikkhary ashar moto sobcheye gurutto-purno point gulo dao.",
      summary: "5-7 ta choto point-e sar-songkhep lekho.",
      revision: "Exam-er age fast revision-er jonno sutra o main line dao.",
      bilingual: "Protiti point Bangla o English duivashay lekho.",
      backbencher: "Khb sohoj vashay pass korar moto short guide dao."
    };

    const rule = modeRules[mode] || modeRules.note;
    const cleanText = String(topic || prompt || "").trim().slice(0, 800);
    if (!cleanText) {
      return { statusCode: 400, body: JSON.stringify({ error: "Topic likhun." }) };
    }

    const finalPrompt = [
      `Class: ${cls || "NCTB"}`,
      `Topic: ${cleanText}`,
      `Rule: ${rule}`,
      "Fake math formula ba Admin Panel text dibe na."
    ].join("\n");

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: finalPrompt }] }]
      })
    });

    const data = await res.json();
    if (!res.ok) {
      return {
        statusCode: res.status,
        body: JSON.stringify({ error: "AI server busy, ektu por abar chesta korun." })
      };
    }

    const text =
      data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join("\n") ||
      "Konoh uttor asheni.";

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ok: true, text })
    };
  } catch {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "Network error, abar chesta korun." })
    };
  }
}

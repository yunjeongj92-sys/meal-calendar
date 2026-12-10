const { cached, fetchDetail } = require("./_lib");
module.exports = async (req, res) => {
  const n = String(req.query.n || "");
  if (!/^\d{4,12}$/.test(n)) return res.status(400).json({ error: "잘못된 글 번호" });
  try {
    const data = await cached("meal:" + n, 86400, () => fetchDetail(n));
    res.setHeader("Cache-Control", "s-maxage=3600, stale-while-revalidate=86400");
    res.status(200).json(data);
  } catch (e) {
    res.status(502).json({ error: String(e.message || e) });
  }
};

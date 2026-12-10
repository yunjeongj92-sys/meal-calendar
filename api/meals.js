const { cached, buildIndex } = require("./_lib");
module.exports = async (req, res) => {
  try {
    const pages = Math.min(Number(req.query.pages) || 14, 30);
    const data = await cached("meals:index:" + pages, 3600, () => buildIndex(pages));
    res.setHeader("Cache-Control", "s-maxage=600, stale-while-revalidate=3600");
    res.status(200).json(data);
  } catch (e) {
    res.status(502).json({ error: String(e.message || e) });
  }
};

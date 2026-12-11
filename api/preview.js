// 학교 문서 미리보기 연결: fileKey -> 학교 문서뷰어 주소로 이동 (실패하면 내려받기 링크로 이동)
const BASE = "https://school.gyo6.net";
module.exports = async (req, res) => {
  const key = String(req.query.key || "");
  if (!/^[0-9a-f]{32}$/i.test(key)) return res.status(400).send("잘못된 파일 키입니다.");
  const download = `${BASE}/common/nttFileDownload.do?fileKey=${key}`;
  res.setHeader("Cache-Control", "no-store");
  try {
    const r = await fetch(BASE + "/common/nttFileView.do", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "X-Requested-With": "XMLHttpRequest",
        "User-Agent": "Mozilla/5.0 (compatible; GumiWondangMealCalendar/1.0)",
        Referer: BASE + "/gumiwondang/main.do",
      },
      body: "dwldUrl=" + key,
    });
    const j = await r.json();
    if (j && j.fileCk === "Y" && j.fid) {
      const viewer = `http://viewer20.gyo6.net:8080/SynapDocViewServer/job?fileType=URL&fid=${encodeURIComponent(j.fid)}&filePath=${BASE.replace("https", "http")}/common/nttFileDownload.do?fileKey=${key}&sync=true`;
      return res.redirect(302, viewer);
    }
  } catch (e) {}
  res.redirect(302, download);
};

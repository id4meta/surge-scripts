try {
  const obj = JSON.parse($response.body || "{}");
  if (obj && obj.data) {
    if (Array.isArray(obj.data.sections_v2)) {
      obj.data.sections_v2 = obj.data.sections_v2.filter(
        (s) => s && s.title !== "推荐服务"
      );
    }
    delete obj.data.live_tip;
    delete obj.data.vip_section;
    delete obj.data.vip_section_v2;
    delete obj.data.modular_vip_section;
    delete obj.data.answer;
    $done({ body: JSON.stringify(obj) });
  } else {
    $done({});
  }
} catch (e) {
  $done({});
}

try {
  const obj = JSON.parse($response.body || "{}");
  if (obj && obj.data) {
    if (Array.isArray(obj.data.sections_v2)) {
      obj.data.sections_v2 = obj.data.sections_v2
        .filter((s) => s && (!s.title || s.title === "更多服务"))
        .map((s) => {
          if (s.title === "更多服务" && Array.isArray(s.items)) {
            return {
              ...s,
              items: s.items.filter((it) => it && (it.id === 407 || it.id === 410)),
            };
          }
          return s;
        });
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

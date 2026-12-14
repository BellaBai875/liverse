import { useState, type ChangeEvent } from "react";
import { ArrowLeft, ImageUp, LayoutGrid, Save } from "lucide-react";
import { initialLayouts, initialShows, readSeatAdminState, writeSeatAdminState, type LayoutProfile } from "./layout-admin";
import "./seat-admin.css";

export function SeatAdmin({ onClose }: { onClose: () => void }) {
  const [state, setState] = useState(readSeatAdminState);
  const [name, setName] = useState("");
  const [seats1F, setSeats1F] = useState(776);
  const [chart, setChart] = useState("");
  const [notice, setNotice] = useState("");
  const pickChart = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 3 * 1024 * 1024) {
      setNotice("请选择 3 MB 以内的 PNG、JPG 或 WebP 座位图");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setChart(String(reader.result));
    reader.readAsDataURL(file);
    setNotice("");
  };
  const createLayout = () => {
    if (!name.trim() || !chart) {
      setNotice("请填写排布名称并上传座位图");
      return;
    }
    const item: LayoutProfile = { id: `custom-${crypto.randomUUID()}`, name: name.trim(), seats1F, chart };
    setState((current) => ({ ...current, layouts: [...current.layouts, item] }));
    setName(""); setChart(""); setNotice("座位图已加入排布列表。请为场次选择对应排布后保存。");
  };
  const assign = (showId: string, layoutId: string) => setState((current) => ({
    ...current,
    shows: current.shows.map((show) => show.id === showId ? { ...show, layoutId } : show),
  }));
  const save = () => {
    writeSeatAdminState(state);
    setNotice("已保存场次与座位排布。返回演示页后将应用所选排布。");
  };
  return <main className="seat-admin">
    <header className="seat-admin-top"><button onClick={onClose}><ArrowLeft size={17} /> 返回演示</button><span>LIVERSE / SEAT MANAGEMENT</span></header>
    <div className="seat-admin-content">
      <p className="seat-admin-eyebrow">SHANGHAI · OPERATIONS</p><h1>场次与座位排布</h1>
      <p className="seat-admin-intro">每个场次绑定一个排布，多个场次可以共用。2F 固定 408 席，排布只调整 1F。</p>
      <section className="seat-admin-card">
        <div className="seat-admin-card-title"><LayoutGrid size={18} /><div><h2>场次配置</h2><p>演示场次可以共用相同的排布方式</p></div></div>
        {state.shows.map((show) => <label className="seat-admin-show" key={show.id}><span><strong>{show.name}</strong><small>场次 {show.id}</small></span><select aria-label={`${show.name}座位排布`} value={show.layoutId} onChange={(event) => assign(show.id, event.target.value)}>{state.layouts.map((layout) => <option value={layout.id} key={layout.id}>{layout.name} · {layout.seats1F + 408} 席</option>)}</select></label>)}
      </section>
      <section className="seat-admin-card">
        <div className="seat-admin-card-title"><ImageUp size={18} /><div><h2>添加座位图排布</h2><p>上传图纸作为排布资料，名称用于场次选择</p></div></div>
        <label className="seat-admin-field">排布名称<input value={name} onChange={(event) => setName(event.target.value)} placeholder="例如：全坐席（有过道）1184" /></label>
        <label className="seat-admin-field seat-count-field">1F 座位方案<select value={seats1F} onChange={(event) => setSeats1F(Number(event.target.value))}><option value={776}>776 席 · 有过道 · 总计 1184 席</option><option value={800}>800 席 · 现有数据 · 总计 1208 席</option></select></label>
        <label className="seat-chart-upload"><input type="file" accept="image/png,image/jpeg,image/webp" onChange={pickChart} /><ImageUp size={20} /><strong>{chart ? "座位图已选择" : "上传座位分布图"}</strong><small>PNG、JPG 或 WebP，最大 3 MB</small></label>
        {chart && <img className="seat-chart-thumb" src={chart} alt="已上传的座位分布图" />}
        <button className="seat-admin-secondary" onClick={createLayout}>加入排布列表</button>
      </section>
      <section className="seat-admin-card">
        <h2>已保存的排布</h2>
        {state.layouts.map((layout) => <div className="seat-layout-row" key={layout.id}><div><strong>{layout.name}</strong><small>1F {layout.seats1F} 席 · 2F 固定 408 席 · 总计 {layout.seats1F + 408} 席</small></div>{layout.chart ? <img src={layout.chart} alt={`${layout.name}图纸缩略图`} /> : <span className="seat-layout-default">基础数据</span>}</div>)}
      </section>
      {notice && <p className="seat-admin-notice" role="status">{notice}</p>}
      <button className="seat-admin-save" onClick={save}><Save size={17} />保存配置</button>
      <p className="seat-admin-footnote">当前为演示后台，配置保存在此浏览器。上传图纸作为排布参考资料，座位编号沿用已录入的座位数据。</p>
      <button className="seat-admin-reset" onClick={() => { localStorage.removeItem("liverse.seat-admin.v1"); setState({ layouts: initialLayouts, shows: initialShows }); setNotice("已恢复初始演示配置"); }}>恢复初始演示配置</button>
    </div>
  </main>;
}

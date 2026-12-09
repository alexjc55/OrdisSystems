import "./_group.css";
import "./AdminRedesign.css";
import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  Activity, ArrowDown, ArrowLeft, ArrowUpRight, Bell, CalendarDays, Check, CheckCircle2,
  ChevronDown, ChevronLeft, ChevronRight, CircleDollarSign, Clock3, FileText,
  LayoutGrid, List, MapPin, MoreHorizontal, Package, Plus, Search,
  ShoppingBag, ShoppingCart, SlidersHorizontal, Store, Tag, Truck, Users, Utensils,
  X, BarChart3, Languages, ShieldCheck, Palette, Mail, ScanBarcode, LogOut, Pencil,
  ExternalLink, Eye, Star, ArrowUpDown
} from "lucide-react";

type ViewName = "Заказы" | "Товары" | "Настройки магазина" | string;
type OrderStatus = "Новый" | "Готовится" | "В доставке" | "Доставлен";
type Order = { id: number; name: string; phone: string; items: string; slot: string; status: OrderStatus; paid: boolean; total: number; address: string };

const initialOrders: Order[] = [
  { id:1048,name:"Мария Соколова",phone:"+972 54-319-28-41",items:"Сырный сет, оливки, хлеб",slot:"12:30–13:00",status:"Новый",paid:true,total:186,address:"Тель-Авив, ул. Дизенгоф, 82" },
  { id:1047,name:"Александр Волков",phone:"+972 52-881-06-13",items:"Колбаса крафтовая ×2, горчица",slot:"12:15–12:45",status:"Готовится",paid:true,total:248,address:"Рамат-Ган, ул. Бялик, 14" },
  { id:1046,name:"Елена Кац",phone:"+972 50-447-19-62",items:"Салат «Абжерка», хлеб на закваске",slot:"12:00–12:30",status:"В доставке",paid:false,total:132,address:"Гиватаим, ул. Вейцман, 31" },
  { id:1045,name:"Давид Мельник",phone:"+972 54-230-71-58",items:"Сырный сет, оливки маринованные",slot:"11:45–12:15",status:"Готовится",paid:true,total:214,address:"Тель-Авив, ул. Бен-Иегуда, 105" },
  { id:1044,name:"Ирина Леви",phone:"+972 52-638-44-09",items:"Хлеб на закваске, салат «Абжерка»",slot:"11:30–12:00",status:"Доставлен",paid:true,total:96,address:"Холон, ул. Соколов, 7" },
  { id:1043,name:"Николай Гринберг",phone:"+972 54-770-05-26",items:"Колбаса говяжья, сырный сет",slot:"11:15–11:45",status:"Доставлен",paid:true,total:321,address:"Тель-Авив, ул. Флорентин, 23" },
  { id:1042,name:"София Бен-Ами",phone:"+972 50-115-62-87",items:"Оливки, хлеб на закваске",slot:"11:00–11:30",status:"В доставке",paid:true,total:118,address:"Рамат-Авив, ул. Эйнштейна, 9" },
];
type Product = { name:string; code:string; category:string; price:number; stock:number; available:boolean; image:string; sort:number };
const initialProducts: Product[] = [
  { name:"Баклажаны по-азиатски",code:"ORD-0421",category:"Салаты",price:6.9,stock:14,available:true,image:"/__mockup/images/admin-products-eggplant.jpg",sort:0 },
  { name:"Бефстроганов из говядины",code:"ORD-0318",category:"Горячие блюда",price:12.9,stock:9,available:true,image:"/__mockup/images/admin-products-beef.jpg",sort:0 },
  { name:"Блинчики с мясом",code:"ORD-0106",category:"Выпечка",price:8.5,stock:21,available:true,image:"/__mockup/images/admin-products-pancakes-meat.jpg",sort:0 },
  { name:"Блинчики с творогом",code:"ORD-0227",category:"Выпечка",price:7.9,stock:6,available:true,image:"/__mockup/images/admin-products-pancakes-cheese.jpg",sort:0 },
  { name:"Домашние блинчики",code:"ORD-0512",category:"Десерты",price:7.9,stock:4,available:false,image:"/__mockup/images/admin-products-pancakes-classic.jpg",sort:0 },
];

const navGroups = [
  { title:"Продажи", items:[["Заказы",ShoppingCart],["Аналитика",BarChart3],["Купоны и лояльность",Tag]] },
  { title:"Каталог", items:[["Товары",Package],["Категории",LayoutGrid],["Переводы",Languages]] },
  { title:"Магазин", items:[["Настройки магазина",Store],["Выходные дни",CalendarDays],["Филиалы",MapPin],["Темы оформления",Palette]] },
  { title:"Система", items:[["Пользователи",Users],["Права доступа",ShieldCheck],["Push-уведомления",Bell]] },
] as const;
const statusClasses: Record<OrderStatus,string> = { Новый:"status-new",Готовится:"status-cooking","В доставке":"status-delivery",Доставлен:"status-done" };
const statusNext: Record<OrderStatus,OrderStatus> = { Новый:"Готовится",Готовится:"В доставке","В доставке":"Доставлен",Доставлен:"Доставлен" };

export function AdminRedesign() {
  const [activeView,setActiveView] = useState<ViewName>("Товары");
  const [orders,setOrders] = useState<Order[]>(initialOrders);
  const [products,setProducts] = useState(initialProducts);
  const [viewMode,setViewMode] = useState<"Таблица"|"Канбан">("Таблица");
  const [statusFilter,setStatusFilter] = useState("Все статусы");
  const [query,setQuery] = useState("");
  const [productQuery,setProductQuery] = useState("");
  const [categoryFilter,setCategoryFilter] = useState("Все категории");
  const [availabilityFilter,setAvailabilityFilter] = useState("Любая доступность");
  const [settingsTab,setSettingsTab] = useState("Основные");
  const [language,setLanguage] = useState("RU");
  const [modal,setModal] = useState<"order"|"product"|null>(null);
  const [toast,setToast] = useState("");
  const [storeName,setStoreName] = useState("Ordis — Деликатесы");
  const [deliveryFee,setDeliveryFee] = useState("18");
  const [barcodeEnabled,setBarcodeEnabled] = useState(true);
  const [onlinePayments,setOnlinePayments] = useState(true);
  const [emailNotifications,setEmailNotifications] = useState(true);
  const [saved,setSaved] = useState(true);
  const [selectedProducts,setSelectedProducts] = useState<string[]>([]);
  const [favoriteProducts,setFavoriteProducts] = useState<string[]>([]);

  const notify = (message:string) => { setToast(message); window.setTimeout(()=>setToast(""),2400); };
  const filteredOrders = useMemo(()=>orders.filter(o=>(statusFilter==="Все статусы"||o.status===statusFilter)&&(`${o.id} ${o.name} ${o.phone} ${o.items}`.toLowerCase().includes(query.toLowerCase()))),[orders,statusFilter,query]);
  const filteredProducts = useMemo(()=>products.filter(p=>(`${p.name} ${p.code}`.toLowerCase().includes(productQuery.toLowerCase()))&&(categoryFilter==="Все категории"||p.category===categoryFilter)&&(availabilityFilter==="Любая доступность"||(availabilityFilter==="В наличии"&&p.available)||(availabilityFilter==="Скрытые"&&!p.available))),[products,productQuery,categoryFilter,availabilityFilter]);
  const categories = [...new Set(products.map(p=>p.category))];
  const updateStatus = (id:number) => setOrders(prev=>prev.map(o=>o.id===id?{...o,status:statusNext[o.status]}:o));
  const toggleAvailability = (code:string) => setProducts(prev=>prev.map(p=>p.code===code?{...p,available:!p.available}:p));
  const toggleSelectedProduct = (code:string) => setSelectedProducts(prev=>prev.includes(code)?prev.filter(value=>value!==code):[...prev,code]);
  const toggleFavoriteProduct = (code:string) => setFavoriteProducts(prev=>prev.includes(code)?prev.filter(value=>value!==code):[...prev,code]);
  const toggleAllProducts = () => setSelectedProducts(prev=>prev.length===filteredProducts.length?[]:filteredProducts.map(product=>product.code));
  const openCreate = (kind:"order"|"product") => setModal(kind);
  const closeModal = () => setModal(null);
  const submitModal = (event:FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if(modal==="order") {
      const id = Math.max(...orders.map(o=>o.id))+1;
      setOrders(prev=>[{id,name:String(data.get("name")),phone:String(data.get("phone")),items:String(data.get("items")),slot:String(data.get("slot")),status:"Новый",paid:false,total:Number(data.get("total"))||0,address:String(data.get("address"))},...prev]);
      notify(`Заказ №${id} создан`);
    } else if(modal==="product") {
      const name=String(data.get("name"));
      setProducts(prev=>[{name,code:`ORD-${String(600+prev.length).padStart(4,"0")}`,category:String(data.get("category")),price:Number(data.get("price"))||0,stock:Number(data.get("stock"))||0,available:true,image:"/__mockup/images/admin-products-eggplant.jpg",sort:0},...prev]);
      notify("Товар добавлен в каталог");
    }
    closeModal();
  };
  const pageTitle = activeView==="Заказы"?"Заказы":activeView==="Товары"?"Товары":activeView==="Настройки магазина"?"Настройки магазина":activeView;
  const renderOrders = () => <div key="orders" className="oa-page-transition">
    <div className="oa-pagehead">
      <div><div className="oa-eyebrow">Среда, 18 июня · Филиал «Центр»</div><h1 className="oa-title oa-display">Заказы</h1><div className="oa-subtitle">Текущая смена · обновлено только что</div></div>
      <button className="oa-primary" onClick={()=>openCreate("order")}><Plus size={15}/>Создать заказ</button>
    </div>
    <div className="oa-kpis">
      <div className="oa-kpi"><div><div className="oa-kpi-label">Новые</div><div className="oa-kpi-value">8</div><div className="oa-kpi-note">+3 за последний час</div></div><div className="oa-kpi-icon"><ShoppingBag size={17}/></div></div>
      <div className="oa-kpi"><div><div className="oa-kpi-label">В работе</div><div className="oa-kpi-value">12</div><div className="oa-kpi-note">5 готовятся · 7 в пути</div></div><div className="oa-kpi-icon"><Activity size={17}/></div></div>
      <div className="oa-kpi"><div><div className="oa-kpi-label">Выручка за сегодня</div><div className="oa-kpi-value">₪ 4 286</div><div className="oa-kpi-note">На 12,4% выше вчера</div></div><div className="oa-kpi-icon"><CircleDollarSign size={17}/></div></div>
      <div className="oa-kpi"><div><div className="oa-kpi-label">Средний чек</div><div className="oa-kpi-value">₪ 174</div><div className="oa-kpi-note">24 заказа сегодня</div></div><div className="oa-kpi-icon"><ArrowUpRight size={17}/></div></div>
    </div>
    <div className="oa-toolbar">
      <div className="oa-tool-left">
        <div className="oa-search"><Search size={14}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Найти заказ или клиента"/></div>
        <select className="oa-filter-select" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)} aria-label="Фильтр по статусу">
          {["Все статусы","Новый","Готовится","В доставке","Доставлен"].map(s=><option key={s}>{s}</option>)}
        </select>
        <button className="oa-quiet-btn" onClick={()=>notify("Фильтры заказов обновлены")}><SlidersHorizontal size={13}/>Фильтры</button>
      </div>
      <div className="oa-tool-right"><div className="oa-view-toggle">
        <button className={viewMode==="Таблица"?"selected":""} onClick={()=>setViewMode("Таблица")}><List size={13}/>Таблица</button>
        <button className={viewMode==="Канбан"?"selected":""} onClick={()=>setViewMode("Канбан")}><LayoutGrid size={13}/>Канбан</button>
      </div><button className="oa-icon-btn" title="Скачать список" onClick={()=>notify("Список заказов подготовлен")}><ArrowDown size={15}/></button></div>
    </div>
    {viewMode==="Таблица" ? <div className="oa-data-card">
      <table className="oa-table"><thead><tr><th>Заказ</th><th>Покупатель</th><th>Состав заказа</th><th>Доставка</th><th>Статус</th><th>Оплата</th><th>Сумма</th><th></th></tr></thead>
        <tbody>{filteredOrders.map(order=><tr key={order.id}>
          <td><div className="oa-order-number">#{order.id}</div><div className="oa-cell-note">Сегодня, 11:42</div></td>
          <td><div className="oa-customer">{order.name}</div><div className="oa-cell-note">{order.phone}</div></td>
          <td><div>{order.items}</div><div className="oa-cell-note">{order.address}</div></td>
          <td><div className="oa-customer">{order.slot}</div><div className="oa-cell-note">Доставка курьером</div></td>
          <td><span className={`oa-status ${statusClasses[order.status]}`}>{order.status}</span></td>
          <td><span className={`oa-pay ${order.paid?"":"pending"}`}>{order.paid?<CheckCircle2 size={12}/>:<Clock3 size={12}/>} {order.paid?"Оплачен":"Ожидает"}</span></td>
          <td className="oa-price">₪ {order.total}</td>
          <td><div className="oa-row-actions"><button className="oa-icon-btn" title="Открыть заказ" onClick={()=>notify(`Заказ №${order.id} открыт`)}><Pencil size={13}/></button><button className="oa-icon-btn" title="Действия" onClick={()=>updateStatus(order.id)}><MoreHorizontal size={15}/></button></div></td>
        </tr>)}</tbody>
      </table>
      <div className="oa-pagination"><span>Показано {filteredOrders.length} из {orders.length} заказов</span><div className="oa-page-btns"><button><ChevronLeft size={13}/></button><button className="current">1</button><button>2</button><button>3</button><button><ChevronRight size={13}/></button></div></div>
    </div> : <div className="oa-kanban">
      {(["Новый","Готовится","В доставке","Доставлен"] as OrderStatus[]).map(status=>{
        const col=filteredOrders.filter(order=>order.status===status);
        return <section className="oa-kanban-col" key={status}><div className="oa-kanban-head"><span>{status}</span><span className="oa-kanban-count">{col.length}</span></div>
          {col.map(order=><article className="oa-order-card" key={order.id}>
            <div className="oa-card-top"><span className="oa-order-number">#{order.id}</span><span className="oa-card-total">₪ {order.total}</span></div>
            <div className="oa-card-customer">{order.name}</div>
            <div className="oa-card-info"><Clock3 size={12}/>{order.slot}</div>
            <div className="oa-card-info"><Utensils size={12}/>{order.items}</div>
            <div className="oa-card-info"><MapPin size={12}/>{order.address}</div>
            <div className="oa-card-footer"><span className={`oa-pay ${order.paid?"":"pending"}`}>{order.paid?<Check size={11}/>:<Clock3 size={11}/>} {order.paid?"Оплачен":"Ожидает"}</span>{order.status!=="Доставлен"&&<button className="oa-next-btn" onClick={()=>updateStatus(order.id)}>Далее <ArrowLeft size={10}/></button>}</div>
          </article>)}
          {!col.length&&<div className="oa-cell-note" style={{padding:"20px 5px"}}>Пока нет заказов</div>}
        </section>
      })}
    </div>}
  </div>;

  const renderProducts = () => <div key="products" className="oa-page-transition oa-products-page">
    <div className="oa-admin-heading"><h1 className="oa-title oa-display">Панель администратора</h1><p>Управление вашим интернет-магазином</p></div>
    <section className="oa-products-panel">
      <div className="oa-products-panel-head">
        <div className="oa-products-title-wrap">
          <span className="oa-products-heading-icon"><Package size={20}/></span>
          <div><h2>Товары</h2><p>Управление каталогом товаров</p></div>
        </div>
        <button className="oa-primary" onClick={()=>openCreate("product")}><Plus size={15}/>Добавить товар</button>
      </div>
      {selectedProducts.length>0&&<div className="oa-bulk-bar"><span>Выбрано: {selectedProducts.length}</span><button onClick={()=>notify("Выбранные товары отмечены как доступные")}>Сделать доступными</button><button onClick={()=>setSelectedProducts([])}>Снять выделение</button></div>}
      <div className="oa-product-toolbar">
        <div className="oa-search oa-product-search"><Search size={15}/><input value={productQuery} onChange={e=>setProductQuery(e.target.value)} placeholder="Поиск товаров..."/></div>
        <select className="oa-filter-select" value={categoryFilter} onChange={e=>setCategoryFilter(e.target.value)} aria-label="Фильтр по категории"><option>Все категории</option>{categories.map(category=><option key={category}>{category}</option>)}</select>
        <select className="oa-filter-select" value={availabilityFilter} onChange={e=>setAvailabilityFilter(e.target.value)} aria-label="Фильтр по доступности"><option>Все товары</option><option>В наличии</option><option>Скрытые</option></select>
      </div>
      <div className="oa-data-card oa-products-table-card"><table className="oa-table oa-products-table"><thead><tr>
        <th className="oa-check-cell"><input type="checkbox" aria-label="Выбрать все товары" checked={filteredProducts.length>0&&selectedProducts.length===filteredProducts.length} onChange={toggleAllProducts}/></th>
        <th className="oa-product-main-col"><button className="oa-sort-label" onClick={()=>notify("Сортировка по названию товара")}><span>Название товара</span><ArrowUpDown size={12}/></button></th>
        <th>Категория</th><th>Цена</th><th>Сорт.</th><th>Статус</th><th className="oa-actions-heading">Действия</th>
      </tr></thead><tbody>{filteredProducts.map(product=><tr key={product.code} className={selectedProducts.includes(product.code)?"selected":""}>
        <td className="oa-check-cell"><input type="checkbox" aria-label={`Выбрать ${product.name}`} checked={selectedProducts.includes(product.code)} onChange={()=>toggleSelectedProduct(product.code)}/></td>
        <td className="oa-product-main-col"><div className="oa-product-cell"><img className="oa-product-thumb" src={product.image} alt=""/><div><div className="oa-product-name">{product.name}</div><div className="oa-product-code">{product.code}</div></div></div></td>
        <td><span className="oa-category">{product.category}</span></td>
        <td><div className="oa-product-price">₪{product.price.toFixed(2)}</div><div className="oa-product-unit">за 100 г</div></td>
        <td className="oa-sort-order">{product.sort}</td>
        <td><button className={`oa-visibility-btn ${product.available?"visible":""}`} aria-label={product.available?"Товар в продаже":"Товар скрыт"} onClick={()=>toggleAvailability(product.code)}><Eye size={16}/></button></td>
        <td><div className="oa-product-actions"><button className="oa-icon-btn" aria-label="Редактировать товар" title="Редактировать" onClick={()=>notify(`Редактирование: ${product.name}`)}><Pencil size={14}/></button><button className={`oa-icon-btn oa-favorite-btn ${favoriteProducts.includes(product.code)?"favorite":""}`} aria-label="В избранное" title="Закрепить" onClick={()=>toggleFavoriteProduct(product.code)}><Star size={15} fill={favoriteProducts.includes(product.code)?"currentColor":"none"}/></button><button className="oa-icon-btn" aria-label="Дополнительные действия" title="Действия" onClick={()=>notify(`Действия для «${product.name}»`)}><MoreHorizontal size={16}/></button></div></td>
      </tr>)}</tbody></table>
        {filteredProducts.length===0&&<div className="oa-products-empty"><Search size={20}/><strong>Товары не найдены</strong><span>Измените запрос или выберите другую категорию.</span></div>}
        <div className="oa-pagination"><span>Показано {filteredProducts.length} из {products.length} товаров</span><div className="oa-page-btns"><button aria-label="Предыдущая страница"><ChevronLeft size={13}/></button><button className="current">1</button><button>2</button><button>3</button><button aria-label="Следующая страница"><ChevronRight size={13}/></button></div></div>
      </div>
    </section>
  </div>;

  const renderSettings = () => {
    const tabs = ["Основные","Доставка и оплата","Почта и уведомления","Интеграции и штрих-коды"];
    const sectionContent = () => {
      if(settingsTab==="Основные") return <>
        <SettingRow label="Название магазина" help="Будет отображаться покупателям на сайте и в уведомлениях"><input className="oa-input" value={storeName} onChange={e=>{setStoreName(e.target.value);setSaved(false)}}/></SettingRow>
        <SettingRow label="Короткое описание" help="Несколько слов о вашем магазине и ассортименте"><input className="oa-input" defaultValue="Деликатесы ручной работы и продукты от местных производителей" onChange={()=>setSaved(false)}/></SettingRow>
        <SettingRow label="Язык магазина" help="Основной язык витрины и писем клиентам"><select className="oa-select" defaultValue="Русский" onChange={()=>setSaved(false)}><option>Русский</option><option>עברית</option><option>English</option><option>العربية</option></select></SettingRow>
        <SettingRow label="Часовой пояс" help="Время заказов и расписания филиала"><select className="oa-select" defaultValue="Иерусалим (GMT+3)" onChange={()=>setSaved(false)}><option>Иерусалим (GMT+3)</option><option>Иерусалим (GMT+2)</option></select></SettingRow>
      </>;
      if(settingsTab==="Доставка и оплата") return <>
        <SettingRow label="Стоимость доставки" help="Базовая стоимость доставки по городу"><div style={{display:"flex",alignItems:"center",gap:7}}><input className="oa-input" style={{width:105}} value={deliveryFee} onChange={e=>{setDeliveryFee(e.target.value);setSaved(false)}}/><span style={{color:"#829087"}}>₪</span></div></SettingRow>
        <SettingRow label="Бесплатная доставка от" help="Заказы выше указанной суммы доставляются бесплатно"><div style={{display:"flex",alignItems:"center",gap:7}}><input className="oa-input" style={{width:105}} defaultValue="250" onChange={()=>setSaved(false)}/><span style={{color:"#829087"}}>₪</span></div></SettingRow>
        <SettingRow label="Оплата банковской картой" help="Принимать онлайн-платежи на сайте"><button className={`oa-switch ${onlinePayments?"on":""}`} onClick={()=>{setOnlinePayments(!onlinePayments);setSaved(false)}}><span/></button></SettingRow>
        <SettingRow label="Оплата при получении" help="Наличные или карта курьеру"><button className="oa-switch on" onClick={e=>{e.currentTarget.classList.toggle("on");setSaved(false)}}><span/></button></SettingRow>
      </>;
      if(settingsTab==="Почта и уведомления") return <>
        <SettingRow label="Статус SMTP-подключения" help="Отправка писем о статусе заказа и новых покупках"><span className="oa-smtp">Подключено</span></SettingRow>
        <SettingRow label="Адрес отправителя" help="Покупатели видят этот адрес в письмах"><input className="oa-input" defaultValue="orders@ordis.co.il" onChange={()=>setSaved(false)}/></SettingRow>
        <SettingRow label="Уведомления о новых заказах" help="Сообщать команде о заказе по электронной почте"><button className={`oa-switch ${emailNotifications?"on":""}`} onClick={()=>{setEmailNotifications(!emailNotifications);setSaved(false)}}><span/></button></SettingRow>
        <SettingRow label="Копия для менеджера" help="Дополнительный адрес для уведомлений"><input className="oa-input" defaultValue="manager@ordis.co.il" onChange={()=>setSaved(false)}/></SettingRow>
      </>;
      return <>
        <SettingRow label="Система штрих-кодов" help="Автоматически создавать коды для новых товаров"><button className={`oa-switch ${barcodeEnabled?"on":""}`} onClick={()=>{setBarcodeEnabled(!barcodeEnabled);setSaved(false)}}><span/></button></SettingRow>
        <SettingRow label="Формат штрих-кода" help="Формат для печати этикеток и внутреннего учёта"><select className="oa-select" defaultValue="EAN-13" onChange={()=>setSaved(false)}><option>EAN-13</option><option>Code 128</option><option>QR-код</option></select></SettingRow>
        <SettingRow label="Интеграция с кассой" help="Синхронизация товаров и остатков с точкой продаж"><span className="oa-smtp">Активна</span></SettingRow>
        <SettingRow label="Склад филиала" help="Основной склад для списания товаров по заказам"><select className="oa-select" defaultValue="Центральный склад"><option>Центральный склад</option><option>Филиал — Центр</option></select></SettingRow>
      </>;
    };
    return <div key="settings" className="oa-page-transition">
      <div className="oa-pagehead"><div><div className="oa-eyebrow">Магазин · управление</div><h1 className="oa-title oa-display">Настройки магазина</h1><div className="oa-subtitle">Один магазин, все важные детали — в порядке</div></div><button className="oa-quiet-btn" onClick={()=>notify("Предпросмотр витрины открыт")}><ExternalLink size={13}/>Предпросмотр витрины</button></div>
      <div className="oa-settings-layout">
        <nav className="oa-settings-nav">{tabs.map((tab,index)=><button key={tab} className={settingsTab===tab?"selected":""} onClick={()=>setSettingsTab(tab)}>{[<Store size={13}/>,<Truck size={13}/>,<Mail size={13}/>,<ScanBarcode size={13}/>][index]}<span style={{marginLeft:8}}>{tab}</span></button>)}</nav>
        <section className="oa-settings-card">
          <div className="oa-settings-card-head"><h2>{settingsTab}</h2><p>Настройте, как работает ваш магазин и что видят покупатели.</p></div>
          <div className="oa-settings-body">{sectionContent()}</div>
          <div className="oa-savebar"><span className="oa-saved-note">{saved?"Все изменения сохранены":"Есть несохранённые изменения"}</span><button className="oa-primary" onClick={()=>{setSaved(true);notify("Настройки сохранены")}}><Check size={14}/>Сохранить изменения</button></div>
        </section>
      </div>
    </div>;
  };

  const renderPlaceholder = () => {
    const iconMap:Record<string,typeof ShoppingCart> = {"Аналитика":BarChart3,"Купоны и лояльность":Tag,"Категории":LayoutGrid,"Переводы":Languages,"Выходные дни":CalendarDays,"Филиалы":MapPin,"Темы оформления":Palette,"Пользователи":Users,"Права доступа":ShieldCheck,"Push-уведомления":Bell};
    const Icon=iconMap[activeView]||FileText;
    return <div className="oa-placeholder"><div><div className="oa-placeholder-icon"><Icon size={22}/></div><div className="oa-eyebrow">Раздел магазина</div><h2>{activeView}</h2><p>Рабочее пространство раздела готово. Здесь команда Ordis сможет управлять {activeView.toLowerCase()} в едином стиле с заказами и каталогом.</p><button className="oa-primary" onClick={()=>notify(`Раздел «${activeView}» выбран`)}><Plus size={14}/>Добавить запись</button></div></div>;
  };

  return <div className="ordis-admin">
    <div className="oa-shell">
      <main className="oa-main">
        <header className="oa-topbar">
          <div className="oa-brand">
            <div className="oa-brand-mark"><Utensils size={19}/></div>
            <div><div className="oa-brand-name">Деловая колбаса</div><div className="oa-brand-caption">ПАНЕЛЬ УПРАВЛЕНИЯ · ORDIS</div></div>
            <span className="oa-brand-seal">МАГАЗИН<br/>С 2018</span>
          </div>
          <div className="oa-top-right">
            <div className="oa-search"><Search size={14}/><input placeholder="Поиск в панели" onKeyDown={e=>{if(e.key==="Enter")notify("Поиск по панели выполнен")}}/></div>
            <div className="oa-lang" aria-label="Язык интерфейса">{["RU","EN","HE","AR"].map(lang=><button key={lang} className={language===lang?"chosen":""} onClick={()=>{setLanguage(lang);if(lang!=="RU")notify("Язык интерфейса переключён на "+lang)}}>{lang}</button>)}</div>
            <button className="oa-site-btn" onClick={()=>notify("Витрина магазина открыта")}><ExternalLink size={13}/>На сайт</button>
            <button className="oa-profile" onClick={()=>notify("Профиль администратора")}><span className="oa-avatar">АК</span><span><span className="oa-profile-name">Анна Климова</span><span className="oa-profile-role">Администратор</span></span><ChevronDown size={12} style={{color:"#89958c"}}/></button>
          </div>
        </header>
        <nav className="oa-nav-scroll">{navGroups.map(group=><div className="oa-nav-group" key={group.title}><div className="oa-nav-heading">{group.title}</div>{group.items.map(([label,Icon])=><button key={label} className={`oa-nav-item ${activeView===label?"active":""}`} onClick={()=>{setActiveView(label);setQuery("");setProductQuery("")}}><Icon/><span>{label}</span>{label==="Заказы"&&<span className="oa-nav-badge">8</span>}</button>)}</div>)}</nav>
        <div className="oa-branch"><span className="oa-branch-dot"/><div><div className="oa-branch-label">СЕЙЧАС РАБОТАЕТ</div><div className="oa-branch-name">Центр · Тель-Авив</div></div><span className="oa-branch-hours">Приём заказов открыт · до 22:00</span><ChevronDown size={13} style={{marginLeft:"auto",color:"#829087"}}/></div>
        <div className="oa-content">
          {activeView==="Заказы"?renderOrders():activeView==="Товары"?renderProducts():activeView==="Настройки магазина"?renderSettings():renderPlaceholder()}
        </div>
      </main>
    </div>
    {modal&&<div className="oa-modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)closeModal()}}><form className="oa-modal" onSubmit={submitModal}>
      <div className="oa-modal-head"><h2>{modal==="order"?"Новый заказ":"Новый товар"}</h2><button type="button" className="oa-icon-btn" onClick={closeModal}><X size={16}/></button></div>
      {modal==="order"?<div className="oa-modal-body">
        <Field label="Имя покупателя"><input name="name" placeholder="Например, Анна Леви" required/></Field><Field label="Телефон"><input name="phone" placeholder="+972 50-000-00-00" required/></Field>
        <Field label="Состав заказа"><input name="items" placeholder="Название товаров" required/></Field><Field label="Сумма, ₪"><input name="total" type="number" min="0" placeholder="120" required/></Field>
        <Field label="Время доставки"><input name="slot" placeholder="14:00–14:30" required/></Field><Field label="Адрес"><input name="address" placeholder="Город, улица, дом" required/></Field>
      </div>:<div className="oa-modal-body">
        <Field label="Название товара"><input name="name" placeholder="Например, сырный сет" required/></Field><Field label="Категория"><select name="category">{categories.map(c=><option key={c}>{c}</option>)}</select></Field>
        <Field label="Цена, ₪"><input name="price" type="number" min="0" placeholder="45" required/></Field><Field label="Остаток"><input name="stock" type="number" min="0" placeholder="12"/></Field>
      </div>}
      <div className="oa-modal-foot"><button type="button" className="oa-quiet-btn" onClick={closeModal}>Отмена</button><button type="submit" className="oa-primary"><Plus size={14}/>{modal==="order"?"Создать заказ":"Добавить товар"}</button></div>
    </form></div>}
    {toast&&<div className="oa-toast">{toast}</div>}
  </div>;
}

function Field({label,children}:{label:string;children:ReactNode}) {
  return <div className="oa-field"><label>{label}</label>{children}</div>;
}
function SettingRow({label,help,children}:{label:string;help:string;children:ReactNode}) {
  return <div className="oa-setting-row"><div><div className="oa-setting-label">{label}</div><div className="oa-setting-help">{help}</div></div><div>{children}</div></div>;
}

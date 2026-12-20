export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div>
          <h6>Готель «Карпатська Зоря»</h6>
          <p className="small mb-0">м. Львів, вул. Прикладна, 1</p>
        </div>
        <div>
          <h6>Контакти</h6>
          <p className="small mb-0"><i className="bi bi-telephone me-1" />+380 32 000 00 00</p>
          <p className="small mb-0"><i className="bi bi-envelope me-1" />booking@hotel.ua</p>
        </div>
        <div>
          <h6>Умови</h6>
          <p className="small mb-0">Заїзд з 14:00, виїзд до 12:00. Знижка 10% від 7 ночей.</p>
        </div>
      </div>
      <p className="text-center small mt-3 mb-0 opacity-75">© {new Date().getFullYear()} Курсова робота «Веб-орієнтована система бронювання готелю»</p>
    </footer>
  );
}

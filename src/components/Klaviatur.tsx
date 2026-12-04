// Dekorative Klaviatur über eine Oktave (C bis H) mit Notennamen.
const weiss = ['C', 'D', 'E', 'F', 'G', 'A', 'H']
const schwarzNach = new Set(['C', 'D', 'F', 'G', 'A'])

export function Klaviatur() {
  return (
    <div className="klaviatur" role="img" aria-label="Klaviatur mit den Tönen C bis H">
      {weiss.map((ton) => (
        <div key={ton} className="taste-weiss">
          <span>{ton}</span>
          {schwarzNach.has(ton) && <div className="taste-schwarz" />}
        </div>
      ))}
    </div>
  )
}

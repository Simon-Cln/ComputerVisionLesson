import { api } from "../api";
import { useLoad } from "../lib/data";
import { splitSections } from "../chouette/AnswerCard";

/* Trois fragments réels du produit, pour les cartes de l'accueil. Chacun affiche les données de Simon
   quand elles existent ; sinon un exemple, étiqueté « exemple ». */
const plain = (md: string) => md.replace(/```[\s\S]*?```/g, "").replace(/[*_`#>$]/g, "").replace(/\s+/g, " ").trim();
const day = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });

export function AskFragment() {
  const { data: last } = useLoad("tutor-last", api.tutorLast);
  const real = !!last;
  const question = last?.question.split("\n\n> ")[0] ?? "C'est quoi une dérivée, concrètement ?";
  const answer = last
    ? plain(splitSections(last.answer)[0]?.body ?? last.answer)
    : "La pente locale : de combien la sortie bouge quand on pousse un peu l'entrée. Pour f(x) = x² en x = 3, elle vaut 6.";
  return (
    <div className="frag">
      <p className="frag-meta">{real ? `ton dernier échange · ${day(last!.at)}` : "exemple · leçon « Qu'est-ce qu'une dérivée ? »"}</p>
      <p className="frag-q">{question}</p>
      <p className="frag-a">{answer.length > 300 ? answer.slice(0, 300).replace(/\s\S*$/, "") + "…" : answer}</p>
    </div>
  );
}

export function RestateFragment() {
  const { data: cards } = useLoad("cards", api.cards);
  const card = [...(cards ?? [])].reverse().find((c) => c.restatement);
  const verdict = card?.restate_verdict === "juste" ? "Juste" : card?.restate_verdict === "presque" ? "Presque" : card ? "À revoir" : "Presque";
  return (
    <div className="frag">
      <p className="frag-meta">{card ? `ta dernière reformulation · ${day(card.created_at)}` : "exemple"}</p>
      <p className="frag-q">« {card?.restatement ?? "On remonte le graphe une fois avec la règle de la chaîne, ça coûte à peu près une passe avant."} »</p>
      <p className="frag-verdict">
        <strong>{verdict}</strong>
        {card ? <span>sur : {card.question.split("\n\n> ")[0]}</span> : <span>il manque : <u>on réutilise les valeurs gardées de la passe avant</u></span>}
      </p>
    </div>
  );
}

export function ReplayStrip() {
  const { data: cards } = useLoad("cards", api.cards);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const offsets = (cards ?? []).flatMap((c) => c.reviews.filter((r) => !r.done_at).map((r) => Math.round((new Date(r.due_on + "T00:00:00").getTime() - today.getTime()) / 86400000)));
  const upcoming = offsets.filter((d) => d >= 0 && d <= 13);
  const real = upcoming.length > 0;
  const counts = Array.from({ length: 14 }, (_, d) => (real ? upcoming.filter((o) => o === d).length : [1, 3, 7].includes(d) ? 1 : 0));
  const late = offsets.filter((d) => d < 0).length;
  return (
    <div className="frag">
      <p className="frag-meta">{real ? `tes ${upcoming.length} révisions des 14 prochains jours${late ? ` · ${late} en retard` : ""}` : "exemple · une question retenue aujourd'hui"}</p>
      <ol className="strip" aria-label="Révisions prévues, jour par jour">
        {counts.map((n, d) => (
          <li key={d} className={n ? "has" : ""}>
            <i style={{ height: n ? 18 + Math.min(n, 4) * 10 : 8 }} />
            <span>{d === 0 ? "auj." : `J+${d}`}</span>
            {n > 0 && <b>{n}</b>}
          </li>
        ))}
      </ol>
    </div>
  );
}

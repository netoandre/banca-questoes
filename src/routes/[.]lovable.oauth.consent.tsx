import { createFileRoute, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

interface OAuthAuthorizationDetails {
  client?: { name?: string };
  redirect_uri?: string;
  scope?: string;
  redirect_url?: string;
  redirect_to?: string;
}

interface OAuthResult<T> {
  data: T | null;
  error: { message: string } | null;
}

interface SupabaseOAuthApi {
  getAuthorizationDetails: (id: string) => Promise<OAuthResult<OAuthAuthorizationDetails>>;
  approveAuthorization: (id: string) => Promise<OAuthResult<{ redirect_url?: string; redirect_to?: string }>>;
  denyAuthorization: (id: string) => Promise<OAuthResult<{ redirect_url?: string; redirect_to?: string }>>;
}

function getOAuthApi(): SupabaseOAuthApi {
  const auth = supabase.auth as unknown as { oauth?: SupabaseOAuthApi };
  if (!auth.oauth) throw new Error("Servidor OAuth indisponível neste cliente.");
  return auth.oauth;
}

const SCOPE_LABELS: Record<string, string> = {
  openid: "Confirmar sua identidade",
  profile: "Compartilhar seu perfil básico",
  email: "Compartilhar seu endereço de e-mail",
};

export const Route = createFileRoute("/.lovable/oauth/consent")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Autorizar acesso — Banca" },
      { name: "description", content: "Autorize um aplicativo ou assistente a acessar sua conta no Banca." },
      { property: "og:title", content: "Autorizar acesso — Banca" },
      { property: "og:description", content: "Autorize um aplicativo ou assistente a acessar sua conta no Banca." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  validateSearch: (s: Record<string, unknown>) => ({
    authorization_id: typeof s["authorization_id"] === "string" ? s["authorization_id"] : "",
  }),
  beforeLoad: async ({ search, location }) => {
    if (!search.authorization_id) throw new Error("Solicitação de autorização inválida ou incompleta.");
    const { data } = await supabase.auth.getSession();
    const next = location.pathname + location.searchStr;
    if (!data.session) throw redirect({ to: "/auth", search: { next } });
  },
  loader: async ({ location }) => {
    const authorizationId = new URLSearchParams(location.search).get("authorization_id") ?? "";
    const [{ data, error }, { data: sessionData }] = await Promise.all([
      getOAuthApi().getAuthorizationDetails(authorizationId),
      supabase.auth.getSession(),
    ]);
    if (error) throw new Error(error.message);
    const immediate = data?.redirect_url ?? data?.redirect_to;
    if (immediate && !data?.client) throw redirect({ href: immediate });
    return { details: data, email: sessionData.session?.user?.email ?? "" };
  },
  component: Consent,
  errorComponent: ({ error }) => (
    <main className="flex min-h-screen items-center justify-center ruled px-4">
      <div className="paper w-full max-w-md p-7">
        <h1 className="text-2xl font-bold text-ink">Não foi possível continuar</h1>
        <p className="mt-2 text-sm text-muted-foreground">{error instanceof Error ? error.message : String(error)}</p>
      </div>
    </main>
  ),
});

function Consent() {
  const { details, email } = Route.useLoaderData();
  const { authorization_id } = Route.useSearch();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const clientName = details?.client?.name ?? "Um aplicativo";
  const scopes = (details?.scope ?? "").split(/\s+/).filter(Boolean);

  async function decide(approve: boolean) {
    setBusy(true);
    setError(null);
    try {
      const oauth = getOAuthApi();
      const { data, error: err } = approve
        ? await oauth.approveAuthorization(authorization_id)
        : await oauth.denyAuthorization(authorization_id);
      if (err) { setBusy(false); setError(err.message); return; }
      const target = data?.redirect_url ?? data?.redirect_to;
      if (!target) { setBusy(false); setError("O servidor de autorização não retornou um redirecionamento."); return; }
      window.location.href = target;
    } catch (e) {
      setBusy(false);
      setError(e instanceof Error ? e.message : "Erro ao processar autorização.");
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center ruled px-4 py-8">
      <div className="paper w-full max-w-md p-7">
        <h1 className="text-2xl font-bold text-ink">Conectar {clientName} ao Banca.</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Isso permite que {clientName} use as ferramentas do Banca como você enquanto estiver conectado.
        </p>
        {email && <p className="mt-4 text-xs text-muted-foreground">Conta conectada: <span className="font-medium text-ink">{email}</span></p>}
        {details?.redirect_uri && <p className="mt-1 break-all text-xs text-muted-foreground">Destino: {details.redirect_uri}</p>}
        {scopes.length > 0 && (
          <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-ink">
            {scopes.map((s) => <li key={s}>{SCOPE_LABELS[s] ?? `Permissão adicional solicitada: ${s}`}</li>)}
          </ul>
        )}
        <p className="mt-4 text-xs text-muted-foreground">
          As permissões e políticas de acesso da sua conta continuam valendo para todos os dados.
        </p>
        {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
        <div className="mt-6 flex gap-2">
          <Button className="flex-1" disabled={busy} onClick={() => decide(true)}>Aprovar</Button>
          <Button variant="outline" className="flex-1" disabled={busy} onClick={() => decide(false)}>Cancelar conexão</Button>
        </div>
      </div>
    </main>
  );
}
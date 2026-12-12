// © 2026 Dolil — ProjectX Player (MIT)
//! Le manifest d'un addon (son "CV") et ce qu'il sait faire.
use super::*;

#[derive(Clone, Serialize, Deserialize, Default)]
pub(crate) struct Manifest {
    pub(crate) id: String,
    pub(crate) name: String,
    #[serde(default)]
    pub(crate) version: String,
    #[serde(default)]
    pub(crate) description: String,
    #[serde(default)]
    pub(crate) logo: Option<String>,
    #[serde(default)]
    pub(crate) resources: Vec<Value>, // "stream" ou { "name": "stream", "types": [...], "idPrefixes": [...] }
    #[serde(default)]
    pub(crate) types: Vec<String>,
    #[serde(default)]
    pub(crate) catalogs: Vec<CatalogueManifest>,
    #[serde(default, rename = "idPrefixes")]
    pub(crate) id_prefixes: Option<Vec<String>>,
}

#[derive(Clone, Serialize, Deserialize)]
pub(crate) struct CatalogueManifest {
    #[serde(rename = "type")]
    pub(crate) type_: String,
    pub(crate) id: String,
    #[serde(default)]
    pub(crate) name: Option<String>,
    #[serde(default)]
    pub(crate) extra: Vec<ExtraManifest>,
    #[serde(default, rename = "extraSupported")]
    pub(crate) extra_supported: Vec<String>,
    #[serde(default, rename = "extraRequired")]
    pub(crate) extra_required: Vec<String>,
}

#[derive(Clone, Serialize, Deserialize)]
pub(crate) struct ExtraManifest {
    pub(crate) name: String,
    #[serde(default, rename = "isRequired")]
    pub(crate) is_required: bool,
    #[serde(default)]
    pub(crate) options: Vec<String>,
}

impl CatalogueManifest {
    /// Les genres proposés par ce catalogue (pour les filtres de "Découvrir").
    pub(crate) fn genres(&self) -> Vec<String> {
        self.extra.iter().find(|e| e.name == "genre").map(|e| e.options.clone()).unwrap_or_default()
    }
    pub(crate) fn gere_recherche(&self) -> bool {
        self.extra.iter().any(|e| e.name == "search") || self.extra_supported.iter().any(|e| e == "search")
    }
    /// Les "extra" obligatoires (un catalogue qui exige "search" ne marche qu'en recherche).
    pub(crate) fn obligatoires(&self) -> Vec<String> {
        let mut liste: Vec<String> = self.extra.iter().filter(|e| e.is_required).map(|e| e.name.clone()).collect();
        liste.extend(self.extra_required.iter().cloned());
        liste
    }
}

#[derive(Clone, Serialize, Deserialize)]
pub(crate) struct Addon {
    pub(crate) url_manifest: String,
    pub(crate) manifest: Manifest,
}

impl Addon {
    /// L'adresse de base : l'URL du manifest sans "/manifest.json".
    pub(crate) fn base(&self) -> &str {
        self.url_manifest.trim_end_matches("/manifest.json")
    }

    /// Cet addon sait-il répondre à `ressource` pour ce type et cet identifiant ?
    pub(crate) fn gere(&self, ressource: &str, type_: &str, id: &str) -> bool {
        let prefixes_ok = |prefixes: Option<&Vec<String>>| {
            prefixes.is_none_or(|liste| liste.is_empty() || liste.iter().any(|p| id.starts_with(p.as_str())))
        };
        self.manifest.resources.iter().any(|r| match r {
            Value::String(nom) => {
                nom == ressource
                    && self.manifest.types.iter().any(|t| t == type_)
                    && prefixes_ok(self.manifest.id_prefixes.as_ref())
            }
            Value::Object(objet) => {
                let nom_ok = objet.get("name").and_then(Value::as_str) == Some(ressource);
                let types: Vec<String> = objet
                    .get("types")
                    .and_then(|t| serde_json::from_value(t.clone()).ok())
                    .unwrap_or_else(|| self.manifest.types.clone());
                let prefixes: Option<Vec<String>> = objet
                    .get("idPrefixes")
                    .and_then(|p| serde_json::from_value(p.clone()).ok())
                    .or_else(|| self.manifest.id_prefixes.clone());
                nom_ok && types.iter().any(|t| t == type_) && prefixes_ok(prefixes.as_ref())
            }
            _ => false,
        })
    }

    pub(crate) fn noms_ressources(&self) -> Vec<String> {
        self.manifest
            .resources
            .iter()
            .filter_map(|r| match r {
                Value::String(s) => Some(s.clone()),
                Value::Object(o) => o.get("name").and_then(Value::as_str).map(String::from),
                _ => None,
            })
            .collect()
    }
}

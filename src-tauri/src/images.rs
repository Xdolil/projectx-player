// © 2026 Dolil — ProjectX Player (MIT)
// =====================================================================
//  images.rs : préparer les images du lecteur pour l'interface
//
//  Avant : on compressait chaque image au moment où l'interface la
//  demandait. En 4K, une compression JPEG prend ~46 ms → ~11 images/s.
//
//  Maintenant, pendant la lecture :
//   - un fil "guetteur" surveille le lecteur et repère chaque nouvelle image ;
//   - DEUX fils "compresseurs" la compressent en JPEG, à tour de rôle ;
//   - la dernière image prête est rangée : quand l'interface la demande,
//     elle est déjà là (la commande répond tout de suite).
//  Deux compressions à la fois = débit doublé, sans ralentir l'interface.
// =====================================================================
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{SyncSender, sync_channel};
use std::sync::{Arc, Mutex};
use std::{thread, time::Duration};

use alhazen_core::{Player, VideoFrame};

use crate::video::Reglages;

/// Une image prête à être envoyée à l'interface.
#[derive(Clone)]
pub struct ImagePrete {
    /// Numéro d'ordre (augmente à chaque nouvelle image).
    pub numero: u64,
    pub largeur: u32,
    pub hauteur: u32,
    /// true = JPEG, false = pixels BGRA bruts
    pub jpeg: bool,
    pub octets: Arc<[u8]>,
}

/// Une image brute à compresser.
struct ACompresser {
    numero: u64,
    largeur: u32,
    hauteur: u32,
    bgra: Arc<[u8]>,
    qualite: u8,
}

const COMPRESSEURS: usize = 2;

/// La file d'images de la lecture en cours, lue par le serveur HTTP (/image).
static COURANTE: Mutex<Option<Arc<Mutex<Option<ImagePrete>>>>> = Mutex::new(None);

/// La dernière image de la lecture en cours, si elle est plus récente que `deja_vue`.
#[allow(clippy::let_and_return)] // le let libère le verrou avant `file` (sinon refus du compilateur)
pub fn courante_apres(deja_vue: u64) -> Option<ImagePrete> {
    let file = COURANTE.lock().unwrap().clone()?;
    let image = file.lock().unwrap().as_ref().filter(|i| i.numero != deja_vue).cloned();
    image
}

/// Plus aucune lecture : le serveur ne renvoie plus d'image.
pub fn retirer() {
    *COURANTE.lock().unwrap() = None;
}

pub struct Preparateur {
    arret: Arc<AtomicBool>,
    derniere: Arc<Mutex<Option<ImagePrete>>>,
}

impl Preparateur {
    pub fn demarrer(lecteur: Arc<Player>, reglages: Arc<Mutex<Reglages>>) -> Self {
        let arret = Arc::new(AtomicBool::new(false));
        let derniere: Arc<Mutex<Option<ImagePrete>>> = Arc::new(Mutex::new(None));

        // Chaque compresseur reçoit les images par une petite file (1 place) :
        // si elle est pleine, l'image est sautée plutôt que de prendre du retard.
        let mut files: Vec<SyncSender<ACompresser>> = Vec::new();
        for _ in 0..COMPRESSEURS {
            let (envoi, reception) = sync_channel::<ACompresser>(1);
            files.push(envoi);
            let derniere = derniere.clone();
            thread::spawn(move || {
                while let Ok(image) = reception.recv() {
                    let mut jpeg = Vec::with_capacity(image.bgra.len() / 12);
                    let ok = jpeg_encoder::Encoder::new(&mut jpeg, image.qualite)
                        .encode(&image.bgra, image.largeur as u16, image.hauteur as u16, jpeg_encoder::ColorType::Bgra)
                        .is_ok();
                    if ok {
                        ranger(&derniere, ImagePrete { numero: image.numero, largeur: image.largeur, hauteur: image.hauteur, jpeg: true, octets: jpeg.into() });
                    }
                }
            });
        }

        // Le guetteur
        {
            let arret = arret.clone();
            let derniere = derniere.clone();
            thread::spawn(move || {
                let mut dernier_pts = None;
                let mut numero = 0u64;
                while !arret.load(Ordering::Relaxed) {
                    if let Some(VideoFrame::Bgra { width, height, bgra, pts }) = lecteur.current_frame()
                        && dernier_pts != Some(pts)
                    {
                        dernier_pts = Some(pts);
                        numero += 1;
                        let (compression, qualite) = {
                            let r = reglages.lock().unwrap();
                            (r.compression, r.qualite_jpeg.clamp(40, 95))
                        };
                        if compression {
                            let image = ACompresser { numero, largeur: width, hauteur: height, bgra, qualite };
                            // Au compresseur libre (à tour de rôle) ; si les deux sont occupés, on saute.
                            let _ = files[(numero as usize) % COMPRESSEURS].try_send(image);
                        } else {
                            ranger(&derniere, ImagePrete { numero, largeur: width, hauteur: height, jpeg: false, octets: bgra });
                        }
                    }
                    thread::sleep(Duration::from_millis(3));
                }
                // En sortant, le guetteur lâche les files : les compresseurs s'arrêtent aussi.
            });
        }

        Preparateur { arret, derniere }
    }

    /// La dernière image prête, si elle est plus récente que `deja_vue`.
    #[cfg(test)]
    pub fn image_apres(&self, deja_vue: u64) -> Option<ImagePrete> {
        self.derniere.lock().unwrap().as_ref().filter(|i| i.numero != deja_vue).cloned()
    }

    /// Cette lecture devient celle que le serveur HTTP montre à l'interface.
    pub fn publier(&self) {
        *COURANTE.lock().unwrap() = Some(self.derniere.clone());
    }
}

/// Range une image prête, sauf si une plus récente est déjà là.
fn ranger(derniere: &Mutex<Option<ImagePrete>>, image: ImagePrete) {
    let mut d = derniere.lock().unwrap();
    if d.as_ref().is_none_or(|x| image.numero > x.numero) {
        *d = Some(image);
    }
}

impl Drop for Preparateur {
    fn drop(&mut self) {
        self.arret.store(true, Ordering::Relaxed);
    }
}

import nibabel as nib,numpy as np,glob,os
from scipy import ndimage as ndi
s="s0763"; ld=lambda p:np.asarray(nib.as_closest_canonical(nib.load(p)).dataobj)
ct=ld(f"sub/{s}/ct.nii.gz").astype(np.float32)
G=dict(lungs=["lung_*"],airway=["trachea"],heart=["heart","atrial_appendage_left"],arteries=["aorta","iliac_artery_*","brachiocephalic_trunk","subclavian_artery_*","common_carotid_artery_*"],
 veins=["inferior_vena_cava","superior_vena_cava","portal_vein_and_splenic_vein","iliac_vena_*","brachiocephalic_vein_*","pulmonary_vein"],liver=["liver"],spleen=["spleen"],kidneys=["kidney_left","kidney_right"],
 stomach=["stomach"],esophagus=["esophagus"],pancreas=["pancreas"],gallbladder=["gallbladder"],colon=["colon"],bowel=["small_bowel","duodenum"],bladder=["urinary_bladder"],prostate=["prostate"],
 adrenals=["adrenal_gland_*"],spine=["vertebrae_*","sacrum"],ribs=["rib_*","sternum","costal_cartilages"],hips=["hip_*"],shoulder=["scapula_*","clavicula_*"],femurs=["femur_*"])
lab=np.zeros(ct.shape,np.uint8); names=list(G)
for i,n in enumerate(names,1):
    for pat in G[n]:
        for p in glob.glob(f"sub/{s}/segmentations/{pat}.nii.gz"): lab[ld(p)>0]=i
for n in ("vertebrae_T1","vertebrae_C7","hip_left","urinary_bladder","prostate","kidney_left","liver","femur_left","clavicula_left"):
    m=np.where(ld(f"sub/{s}/segmentations/{n}.nii.gz")>0)[2]; print(n,m.min(),m.max())
np.savez("vol.npz",ct=ct.astype(np.int16),lab=lab,names=names); print(ct.shape,{n:int((lab==i).sum()) for i,n in enumerate(names,1)})

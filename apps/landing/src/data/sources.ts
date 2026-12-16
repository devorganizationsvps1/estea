/** Doğrulanmış dış kaynaklar. Yalnız sayfada gösterilen iddianın dayanağı. */

export type SourceLink = {
  label: string
  href: string
}

export const sources = {
  haber61Factory: {
    label: 'Haber61, 24 Ekim 2021',
    href: 'https://www.haber61.net/trabzon-haber/24-yasinda-koyune-cay-fabrikasi-kurdu-h437091.html',
  },
  law407: {
    label: '407 sayılı kanun, TBMM',
    href: 'https://www5.tbmm.gov.tr/tutanaklar/KANUNLAR_KARARLAR/kanuntbmmc002/kanuntbmmc002/kanuntbmmc00200407.pdf',
  },
  law3788: {
    label: '3788 sayılı Çay Kanunu, TBMM',
    href: 'https://www5.tbmm.gov.tr/tutanaklar/KANUNLAR_KARARLAR/kanuntbmmc021/kanuntbmmc021/kanuntbmmc02103788.pdf',
  },
  law3092: {
    label: '3092 sayılı Çay Kanunu',
    href: 'https://www.mevzuat.gov.tr/MevzuatMetin/1.5.3092.pdf',
  },
  caykurHistory: {
    label: 'ÇAYKUR tarihçe',
    href: 'https://www.caykur.gov.tr/Pages/Kurumsal/KurumHakkinda.aspx?ItemId=6',
  },
  caykurFactory1947: {
    label: 'ÇAYKUR, ilk fabrika 1947',
    href: 'https://www.caykur.gov.tr/Pages/Kurumsal/KurumHakkinda.aspx?ItemId=6&ItemId2=523&ItemType=Detail',
  },
  caykurHarvest: {
    label: 'ÇAYKUR çay tarımı ders notları',
    href: 'https://caykur.gov.tr/uploads/8.tarim_kisim_mudurlugu_ders_notlari.pdf',
  },
  tepgeTea2024: {
    label: 'TEPGE tarım ürünleri piyasaları, Temmuz 2024',
    href: 'https://www.gtb.org.tr/dosya/pdf/tarim-urunleri-piyasa-raporlari-2024-tarim-ve-orman-bakanligi.pdf',
  },
  patentTeaPacket: {
    label: 'GB189610343A, Google Patents',
    href: 'https://patents.google.com/patent/GB189610343A/en',
  },
  teaBagHistory: {
    label: 'UK Tea & Infusions Association',
    href: 'https://tea.co.uk/the-history-of-the-tea-bag',
  },
  faoTeaPlant: {
    label: 'FAO Ecocrop, Camellia sinensis',
    href: 'https://ecocrop.apps.fao.org/ecocrop/srv/en/cropView?id=599',
  },
} as const satisfies Record<string, SourceLink>

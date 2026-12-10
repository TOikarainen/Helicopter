# Helikopteri

Yhden pelaajan lentopeli. Istut taisteluhelikopterin ohjaamossa ja näet maailman tuulilasin läpi. Ammu dronet alas, mutta varo puita ja kallioita: niihin törmääminen rikkoo helikopteria. Jokaisella tasolla droneja on enemmän ja ne ovat nopeampia. Tasolta 3 alkaen mukana on myös isoja punaisia droneja, joihin pitää osua kolme kertaa.

Pelaa selaimessa: https://toikarainen.github.io/Helicopter/

## Maailma

- Kukkulat, laaksot ja lumihuippuiset vuoret
- Mutkittelevat joet ja järvet
- Yhtenäiset metsät, joissa kasvaa kuusia, mäntyjä, koivuja, lehtipuita ja pensaita
- Pellot ja tiet sekä sillat jokien yli
- Kyliä, joissa on omakotitaloja, latoja, kerrostaloja, saunoja ja kirkkoja
- Kiviä ja isoja kallioita
- Eläimiä: pelloilla lehmiä, lampaita ja hevosia, metsän reunoilla hirviä ja karhuja ja ylhäällä tuntureilla poroja. Ne pakenevat, kun helikopteri lentää matalalla niiden yli.
- Taivaalla pilviä, lintuparvia, kuumailmapalloja ja lentokone, jonka perässä näkyy tiivistysjuova
- Sää vaihtuu itsestään: selkeää, puolipilvistä, pilvistä, sadetta, sumua tai lumisadetta. Sateen jälkeen voi näkyä sateenkaari. Aina on päivä.

## Ohjaamo

Tuulilasin keskellä on HUD-lasi, jossa näkyvät tähtäin, keinohorisontti, nopeus, korkeus ja suunta. Kojelaudassa on kolme näyttöä:

- **HUOLTO**: helikopterin kunto, öljy, polttoaine ja ammukset
- **TUTKA**: dronet punaisina pisteinä ja lähin korjaamo sinisenä H-merkkinä
- **TEHTÄVÄ**: taso, ammutut dronet ja sää

Lisäksi ohjaamossa on kytkimiä, varoitusvaloja, ohjaussauva ja punainen AMMU-nappi, joka näyttää jäljellä olevat ammukset.

## Törmäykset

- Puut, talot, isot kalliot, korjaamon halli ja jyrkät vuorenrinteet rikkovat helikopteria. Loivien mäkien yli helikopteri nousee itsestään.
- Kun este on edessä, ruudulla vilkkuu esimerkiksi "PUU EDESSÄ – NOUSE YLÖS!", varoitusvalo palaa ja kuuluu piippaus.
- Jokainen törmäys vie kunnosta kolmanneksen ja lasiin tulee säröjä. Jos helikopteri törmää, kun kunto on jo lopussa, se menee rikki ja hinataan lähimpään korjaamoon.
- Dronet eivät ammu.

## Korjaamo

- Polttoaine ja öljy kuluvat lentäessä, ja ammukset vähenevät ammuttaessa (täynnä 900).
- Kun jokin on vähissä, varoitusvalo vilkkuu, peli kertoo asiasta ääneen ja helikopteri hidastuu. Kunto, öljy ja polttoaine eivät kuitenkaan lopu kokonaan. Kun ammukset loppuvat, ase vain naksuu.
- Sininen nuoli ja tutkan H-merkki näyttävät tien lähimmälle korjaamolle. Korjaamoita on maastossa noin 3 km:n välein, ja ensimmäinen on heti aloituspaikan edessä.
- Lennä matalalla H-merkin päälle, niin helikopteri laskeutuu itsestään.
- Korjaamossa helikopteri näkyy ulkoa. Ohjaa mekaanikkoa hallin perälle ja hae sieltä 🔧 työkalupakki, 🛢️ öljykannu, ⛽ polttoainekanisteri tai 🎯 ammuslaatikko. Vie tavara helikopterin kyljessä olevaan keltaiseen renkaaseen, niin mittari täyttyy.
- Keltainen nuoli ja puhuttu ohje kertovat, mitä seuraavaksi haetaan. Hallissa katto muuttuu läpinäkyväksi.
- Mekaanikon mukana kulkee koira, ja kissa istuu ammuslaatikoiden päällä.
- Lopuksi LENNÄ!-nappi (tai Enter) nostaa helikopterin ilmaan, ja taso jatkuu.

## Ohjaimet

| | Tietokone | iPad |
|---|---|---|
| Käänny ja nouse tai laske | Nuolinäppäimet | Vedä sormella näytön vasemmalla reunalla |
| Ammu | Välilyönti | Paina sormella muualle näyttöä |
| Korjaamossa: liikuta mekaanikkoa | Nuolinäppäimet | Vedä sormella missä tahansa |

Jos drooni ei näy ikkunasta, oranssi nuoli näyttää, mihin suuntaan pitää kääntyä. Tähtäin muuttuu punaiseksi, kun drooni on lukittu.

Peli puhuu suomea, joten laita ääni päälle. Äänen saa pois oikean yläkulman napista.

iPadilla: avaa linkki Safarissa → Jaa → Lisää Koti-valikkoon, niin peli aukeaa koko näytölle.

## Tekniikka

3D-grafiikka tehdään [Three.js](https://threejs.org/)-kirjastolla (MIT-lisenssi). Selain lataa sen verkosta pelin alussa, joten peli tarvitsee verkkoyhteyden. Maasto, puut, talot ja pilvet luodaan ohjelmallisesti, eikä peli käytä kuvatiedostoja.

Paikallista testausta varten peli pitää avata HTTP-palvelimen kautta, koska JavaScript-moduulit eivät toimi suoraan tiedostosta:

```
python -m http.server 8137
```

Avaa sitten http://localhost:8137/. Säätä voi testata osoitteen lopulla, esimerkiksi `?saa=sade`, `?saa=sumu` tai `?saa=lumi`.

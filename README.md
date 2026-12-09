# Helikopteri

Yhden pelaajan lentopeli. Istut taisteluhelikopterin ohjaamossa ja näet maailman tuulilasin läpi. Ammu dronet alas. Jokaisella tasolla droneja on enemmän ja ne ovat nopeampia. Tasolta 3 alkaen mukana on myös isoja punaisia droneja, joihin pitää osua kolme kertaa.

Pelaa selaimessa: https://toikarainen.github.io/Helicopter/

## Maailma

- Kukkulat, laaksot ja lumihuippuiset vuoret
- Mutkittelevat joet ja järvet
- Yhtenäiset metsät, joissa kasvaa kuusia, mäntyjä, koivuja, lehtipuita ja pensaita
- Pellot ja tiet sekä sillat jokien yli
- Kyliä, joissa on omakotitaloja, latoja, kerrostaloja, saunoja ja kirkkoja
- Taivaalla pilviä, lintuparvia, kuumailmapalloja ja lentokone, jonka perässä näkyy tiivistysjuova
- Sää vaihtuu itsestään: selkeää, puolipilvistä, pilvistä, sadetta, sumua tai lumisadetta. Sateen jälkeen voi näkyä sateenkaari. Aina on päivä.

## Ohjaamo

Tuulilasin keskellä on HUD-lasi, jossa näkyvät tähtäin, keinohorisontti, nopeus, korkeus ja suunta. Kojelaudassa on kolme näyttöä:

- **LENTO**: keinohorisontti, korkeus ja suunta
- **TUTKA**: dronet punaisina pisteinä
- **TEHTÄVÄ**: taso, ammutut dronet ja sää

Lisäksi ohjaamossa on kytkimiä, varoitusvaloja, ohjaussauva ja punainen AMMU-nappi.

## Ohjaimet

| | Tietokone | iPad |
|---|---|---|
| Käänny ja nouse tai laske | Nuolinäppäimet | Vedä sormella näytön vasemmalla reunalla |
| Ammu | Välilyönti | Paina sormella muualle näyttöä |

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

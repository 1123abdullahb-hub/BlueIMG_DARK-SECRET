// The bundled dataset descriptions and the technique chosen (with justification) for each.
const DATASETS = [
  {
    id: 'UODD',
    name: 'UODD · Underwater Object Detection',
    sourceUrl: 'https://github.com/LehiChiang/Underwater-object-detection-dataset',
    description: 'Underwater Object Detection Dataset: sea cucumbers, sea urchins, scallops and starfish photographed in shallow farm waters.',
    problems: ['Strong green/blue color cast', 'Low contrast', 'Slight noise and blur'],
    techniques: [
      { id: 'wb_clahe', why: 'The main issue is a color cast (red channel absorbed) plus flat contrast. Gray-World fixes the cast first, then CLAHE restores local contrast without over-brightening.' },
      { id: 'wb', why: 'Isolates color correction to show how much of the improvement comes from removing the cast alone.' },
      { id: 'clahe', why: 'Shows contrast enhancement on its own; it cannot remove the color cast, so it is used for comparison.' }
    ]
  }
];
module.exports = { DATASETS };

import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';

import { FlyerApiService } from '../../core/api';
import { ListErrorComponent, listState } from '../../shared/list';
import { ReleaseDatePipe } from '../../shared/pipes/release-date';
import { cdnImageUrl, firstScan } from '../../shared/utils/flyer-image';

import { features, stats, heroFlyers } from './home-content';

@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrl: './home.component.sass',
  imports: [RouterLink, ReleaseDatePipe, ListErrorComponent],
})
export class HomeComponent {
  private readonly router = inject(Router);
  private readonly flyerService = inject(FlyerApiService);
  readonly features = features;
  readonly stats = stats;
  readonly heroFlyers = heroFlyers;

  search(text: string) {
    const query = text.trim();
    if (query) void this.router.navigate(['/ulotki'], { queryParams: { p: 0, nazwa: query } });
  }

  readonly recentFlyers = listState(() =>
    this.flyerService.getHighlight().pipe(
      map((res) => {
        const data = res.data
          .flatMap((flyer) => {
            const release = flyer.releases[0];
            const cover = firstScan(flyer.images);
            if (!release?.film || !cover) return [];

            return {
              _id: flyer._id,
              filmId: release.film._id,
              title: release.film.title,
              releaseDate: release.date,
              image: cdnImageUrl(cover.thumbnail || cover.original),
            };
          })
          .sort((a, b) => {
            const dateComparison = a.releaseDate.localeCompare(b.releaseDate);

            return dateComparison !== 0 ? dateComparison : a.title.localeCompare(b.title, 'pl');
          });
        return { data, totalRecords: data.length };
      })
    )
  );
}
